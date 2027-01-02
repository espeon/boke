import { Suspense, useEffect } from "react";
import { CrossFade } from "react-crossfade-simple";
import { useTeal } from "../hooks/useTeal";

function renderArtists(artists: any[]) {
  return (
    <>
      {artists.map((artist, index) =>
        artist.artistMbId ? (
          // link to musicbrainz
          <a
            key={index}
            href={`https://musicbrainz.org/artist/${artist.artistMbId.replace("mbid:", "")}`}
            target="_blank" rel="noopener noreferrer"
            className="dark:text-blue-200 text-blue-800 hover:underline"
          >
            {artist.artistName}
            {index < artists.length - 1 ? ", " : ""}
          </a>
        ) : (
          <span key={index}>
            {artist.artistName}
            {index < artists.length - 1 ? ", " : ""}
          </span>
        ),
      )}
    </>
  );
}

export function Teal() {
  const { data, error, loading } = useTeal(10000);
  console.log("yeah");

  console.log(data, error, loading);

  if (loading || !data) return null;
  if (error) return null;

  // build artists
  const artists = data?.item.artists || [];
  const artistNames = artists.map((a) => a.artistName).join(", ");

  // if no image source, refer to youtube iff originuri is youtube
  let imgSrc =
    data?.imageData === "" && data?.item.originUri?.includes("youtube")
      ? `https://img.youtube.com/vi/${data?.item.originUri?.match(/v=([^&]+)/)?.[1]}/0.jpg`
      : data?.imageData;

  console.log(imgSrc);

  return (
    <CrossFade
      contentKey={
        (data?.isCurrent || "nc") +
        (artistNames || "na") +
        (data?.item.trackName || "nn")
      }
    >
      <div className="flex items-center gap-3">
        {/* if youtube, scale image a bit bigger because it's YouTube */}
        <div className="group relative aspect-square w-20 min-w-20">
          {/* ambilight layer */}
          <img
            src={imgSrc}
            alt=""
            aria-hidden="true"
            className={`pointer-events-none ${data?.item.originUri?.includes("youtube") ? "scale-[1.35]" : ""} absolute inset-0 h-full w-full scale-125 rounded-xl object-cover blur-2xl saturate-150 opacity-10 dark:opacity-80 mix-blend-screen`}
          />
          <img
            src={imgSrc}
            alt=""
            aria-hidden="true"
            className={`pointer-events-none ${data?.item.originUri?.includes("youtube") ? "scale-[1.35]" : ""} absolute inset-0 h-full w-full scale-125 rounded-xl object-cover blur-xl saturate-100 opacity-10 dark:opacity-80 mix-blend-multiply`}
          />

          {/* actual cover */}
          <div className="relative h-full w-full overflow-hidden rounded-xl bg-black">
            <img
              src={imgSrc}
              alt={`${artistNames} - ${data?.item.trackName}`}
              className={`h-full w-full ${data?.item.originUri?.includes("youtube") ? "scale-[1.35]" : ""} object-cover transition-transform duration-300 ease-out`}
              />
          </div>
        </div>
        <div>
          <a href={data?.item.originUri} target="_blank" rel="noopener noreferrer" className="dark:text-white hover:underline">{data?.item.trackName}</a>
          <p className="text-muted-foreground">
            {renderArtists(artists)} {data?.item.releaseName && "-"}{" "}
            {data?.item.releaseName}
          </p>
        </div>
      </div>
    </CrossFade>
  );
}
