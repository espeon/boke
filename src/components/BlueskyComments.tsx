import { useEffect, useState } from "react";

type BlueskyPost = {
  uri: string;
  record?: { text?: string };
  author: { did: string; handle: string; displayName?: string; avatar?: string };
  likeCount?: number;
  replyCount?: number;
  repostCount?: number;
  embed?: {
    $type?: string;
    images?: { alt?: string; fullsize: string; thumb: string }[];
    external?: { uri: string; title?: string; description?: string; thumb?: string };
    record?: { record?: { text?: string } };
  };
};
type Thread = { $type?: string; post?: BlueskyPost; replies?: Thread[] };
type Props = { did: string; postCid: string };

const MAX_DEPTH = 5;

function Reply({ thread, depth = 0 }: { thread: Thread; depth?: number }) {
  const post = thread.post;
  if (!post) return null;
  const rkey = post.uri.split("/").at(-1);

  return (
    <article className="border-border min-w-0 border-l pl-4" style={{ marginLeft: depth ? Math.min(depth * 12, 48) : 0 }}>
      <header className="mb-2 flex items-center gap-3">
        {post.author.avatar && <img className="h-9 w-9 rounded-full object-cover" src={post.author.avatar} alt="" loading="lazy" />}
        <div className="min-w-0">
          <a className="text-foreground font-semibold" href={`https://bsky.app/profile/${post.author.did}`} target="_blank" rel="noreferrer">{post.author.displayName || post.author.handle}</a>
          <div className="text-muted-foreground text-sm">@{post.author.handle}</div>
        </div>
      </header>
      {post.record?.text && <p className="mb-3 whitespace-pre-wrap break-words">{post.record.text}</p>}
      {post.embed?.$type?.includes("images") && post.embed.images && (
        <div className={`mb-3 grid gap-2 ${post.embed.images.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
          {post.embed.images.map((image) => <a key={image.fullsize} href={image.fullsize} target="_blank" rel="noreferrer"><img className="max-h-72 w-full rounded-lg object-cover" src={image.thumb} alt={image.alt || ""} loading="lazy" /></a>)}
        </div>
      )}
      {post.embed?.$type?.includes("external") && post.embed.external && (
        <a className="border-border mb-3 block max-w-md overflow-hidden rounded-lg border" href={post.embed.external.uri} target="_blank" rel="noreferrer">
          {post.embed.external.thumb && <img className="max-h-48 w-full object-cover" src={post.embed.external.thumb} alt="" loading="lazy" />}
          <span className="block p-3"><strong className="block">{post.embed.external.title || post.embed.external.uri}</strong>{post.embed.external.description && <span className="text-muted-foreground mt-1 block text-sm">{post.embed.external.description}</span>}</span>
        </a>
      )}
      {post.embed?.$type?.includes("record") && post.embed.record?.record?.text && <blockquote className="border-border text-muted-foreground mb-3 border-l-2 pl-3">{post.embed.record.record.text}</blockquote>}
      <footer className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <span>{post.likeCount || 0} likes</span><span>{post.repostCount || 0} reposts</span>
        {rkey && <a className="hover:text-foreground underline" href={`https://bsky.app/profile/${post.author.did}/post/${rkey}`} target="_blank" rel="noreferrer">view on bluesky</a>}
      </footer>
      {depth < MAX_DEPTH && thread.replies?.length ? <div className="mt-4 space-y-4">{thread.replies.map((reply) => <Reply key={reply.post?.uri} thread={reply} depth={depth + 1} />)}</div> : null}
      {depth === MAX_DEPTH && thread.replies?.length && rkey ? <a className="mt-2 inline-block text-sm underline" href={`https://bsky.app/profile/${post.author.did}/post/${rkey}`} target="_blank" rel="noreferrer">view more replies on bluesky</a> : null}
    </article>
  );
}

export default function BlueskyComments({ did, postCid }: Props) {
  const [thread, setThread] = useState<Thread | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const uri = `at://${did}/app.bsky.feed.post/${postCid}`;
    const params = new URLSearchParams({ uri, depth: String(MAX_DEPTH + 1), parentHeight: "0" });
    fetch(`https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?${params}`, { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error(`request failed: ${response.status}`); return response.json() as Promise<{ thread?: Thread }>; })
      .then((data) => { if (!data.thread?.post) throw new Error("invalid thread response"); setThread(data.thread); })
      .catch((reason: unknown) => { if (!(reason instanceof DOMException && reason.name === "AbortError")) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [did, postCid]);

  return (
    <section id="comments" className="not-prose border-border mt-12 border-t pt-8" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="mb-6 font-serif text-2xl font-medium">comments</h2>
      {loading ? <p className="text-muted-foreground">loading comments…</p> : error ? <p className="text-muted-foreground">comments are unavailable right now. <a className="underline" href={`https://bsky.app/profile/${did}/post/${postCid}`} target="_blank" rel="noreferrer">view the conversation on bluesky</a>.</p> : thread?.replies?.length ? <div className="space-y-6">{thread.replies.map((reply) => <Reply key={reply.post?.uri} thread={reply} />)}</div> : <p className="text-muted-foreground">no replies yet. <a className="underline" href={`https://bsky.app/profile/${did}/post/${postCid}`} target="_blank" rel="noreferrer">start the conversation on bluesky</a>.</p>}
    </section>
  );
}
