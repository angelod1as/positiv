const VIDEO_ID = /^[\w-]{11}$/
const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"])
// A Short is a vertical video; its embed plays in the same horizontal frame.
const EMBEDDABLE_SECTIONS = new Set(["embed", "shorts"])

function videoId(url: URL): string | null {
  if (url.hostname === "youtu.be") {
    return url.pathname.slice(1)
  }
  if (!YOUTUBE_HOSTS.has(url.hostname)) {
    return null
  }
  if (url.pathname === "/watch") {
    return url.searchParams.get("v")
  }
  const [, section, id] = url.pathname.split("/")
  return EMBEDDABLE_SECTIONS.has(section) ? (id ?? null) : null
}

function youtubeVideoId(link: string): string | null {
  if (!URL.canParse(link)) {
    return null
  }
  const id = videoId(new URL(link))
  return id && VIDEO_ID.test(id) ? id : null
}

export const youtubeEmbedUrl = (link: string): string | null => {
  const id = youtubeVideoId(link)
  return id ? `https://www.youtube.com/embed/${id}` : null
}

export const youtubeThumbnailUrl = (link: string): string | null => {
  const id = youtubeVideoId(link)
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null
}
