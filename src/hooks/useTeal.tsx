"use client";
import { useState, useEffect, useRef } from "react";

// ideally we should be using the api but whatever who cares anymore
// https://selfhosted.social/xrpc/com.atproto.sync.getRecord?did=did%3Aplc%3Ak644h4rq5bjfzcetgsa6tuby&collection=fm.teal.actor.status&rkey=self

const MAIN = "did:plc:k644h4rq5bjfzcetgsa6tuby";
const STORAGE_KEY = "teal-data";
const INVALID_MBID_SPECIFIED_B64_ERROR = "PCFkb2N0eXBlIGh0bWw+CjxodG1sIGxhbmc9ZW4+Cjx0aXRsZT40MDAgQmFkIFJlcXVlc3Q8L3RpdGxlPgo8aDE+QmFkIFJlcXVlc3Q8L2gxPgo8cD5pbnZhbGlkIE1CSUQgc3BlY2lmaWVkPC9wPgo="

interface TealActorStatus {
  // tz datetime
  expiry: string;
  item: TealDefsPlayView;
  // time last submitted
  time: string;
}

interface TealDefsArtist {
  artistMbId?: string;
  artistName: string;
}

interface TealDefsPlayView {
  isrc?: string;
  artists: TealDefsArtist[];
  duration?: number;
  musicServiceUri?: string;
  originUri?: string;
  playedTime?: string;
  recordingMbId?: string;
  releaseMbId?: string;
  releaseName?: string;
  submissionClientAgent?: string;
  trackName: string;
}

type Track = TealActorStatus & { imageData?: string; isCurrent?: boolean }

const imageUrlToBase64 = async (url: string): Promise<string | null> => {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    return null;
  }
};

const fetchTrack = async (did = MAIN): Promise<Track> => {
  const res = await fetch(
    `https://slingshot.firehose.stream/xrpc/com.atproto.repo.getRecord?repo=${encodeURIComponent(did)}&collection=fm.teal.actor.status&rkey=self`,
  );
  const data: TealActorStatus = (await res.json()).value;
  // get album art url from mbid via cover art archive
  const releaseMbId = data?.item?.releaseMbId;
  const albumArtUrl = releaseMbId
    ? `https://coverartarchive.org/release/${releaseMbId}/front-250`
    : null;

  const base64Image = albumArtUrl ? await imageUrlToBase64(albumArtUrl) : null;

  const isCurrent = new Date(data.expiry).getTime() >= Date.now();

  return {
    ...data,
    imageData: base64Image || "",
    isCurrent,
  };
};

// Storage helpers
const saveToStorage = (data: Track) => {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        data,
        timestamp: Date.now(),
      }),
    );
  } catch (error) {
    // Storage not available, ignore
  }
};

const loadFromStorage = (): Track | null => {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (!stored) return null;

    const { data, timestamp } = JSON.parse(stored);
    // Don't use data older than 60 seconds (longer since we have base64 cache)
    if (Date.now() - timestamp > 60000) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }

    return data;
  } catch (error) {
    return null;
  }
};


// Global state shared between all instances
let globalData: Track | null = loadFromStorage();
let globalError: Error | null = null;
let globalLoading: boolean = globalData === null;
let subscribers: Set<() => void> = new Set();
let fetchInterval: NodeJS.Timeout | null = null;
let currentIntervalMs: number = 10000;

const notifySubscribers = () => {
  subscribers.forEach((callback) => callback());
};

const startGlobalFetching = (intervalMs: number, user?: string) => {
  // Only restart if interval changed or not running
  if (fetchInterval && currentIntervalMs === intervalMs) {
    return;
  }

  if (fetchInterval) {
    clearInterval(fetchInterval);
  }

  currentIntervalMs = intervalMs;

  const getData = async () => {
    try {
      const track = await fetchTrack(user);
      globalData = track;
      globalError = null;
      globalLoading = false;
      saveToStorage(track);
      notifySubscribers();
    } catch (err: any) {
      globalError = err;
      globalLoading = false;
      notifySubscribers();
    }
  };

  // Fetch immediately if we don't have data
  if (globalData === null) {
    getData();
  }

  fetchInterval = setInterval(getData, intervalMs);
};

const stopGlobalFetching = () => {
  if (fetchInterval) {
    clearInterval(fetchInterval);
    fetchInterval = null;
  }
};


// jank tanstack query refresher
export function useTeal(intervalMs: number = 10 * 1000, did = MAIN) {
  const [, forceUpdate] = useState({});
  const subscriberRef = useRef<() => void | undefined>(undefined);

  useEffect(() => {
    subscriberRef.current = () => forceUpdate({});

    subscribers.add(subscriberRef.current);

    startGlobalFetching(intervalMs, did);

    // Cleanup
    return () => {
      if (subscriberRef.current) {
        subscribers.delete(subscriberRef.current);
      }

      // Stop fetching if no more subscribers
      if (subscribers.size === 0) {
        stopGlobalFetching();
      }
    };
  }, [intervalMs, did]);

  return {
    data: globalData,
    error: globalError,
    loading: globalLoading,
  };
}

export type UseTealResult = ReturnType<typeof useTeal>;
