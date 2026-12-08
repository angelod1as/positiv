export type Section = { _type: string; _key: string } & Record<string, unknown>

function freeKey(base: string, taken: Set<string>): string {
  let key = base
  for (let suffix = 2; taken.has(key); suffix++) key = `${base}-${suffix}`
  taken.add(key)
  return key
}

// Takes the video out of each Quem faz a Positiv on a Page and puts it, in the
// same write, in a Vídeo Section right after it, so the Page never shows the
// video twice or not at all. Null when no Quem faz a Positiv holds a video
// field any more, which is what makes a second run write nothing.
export function moveFoundersVideo(sections: Section[]): Section[] | null {
  const holdsVideo = (section: Section) =>
    section._type === "founders" &&
    (section.videoUrl != null || section.videoTitle != null)

  if (!sections.some(holdsVideo)) return null

  const taken = new Set(sections.map(({ _key }) => _key))

  return sections.flatMap((section) => {
    if (!holdsVideo(section)) return [section]

    const { videoUrl, videoTitle, ...founders } = section
    if (typeof videoUrl !== "string" || videoUrl.trim() === "") {
      return [founders]
    }

    return [
      founders,
      {
        _type: "videoSection",
        _key: freeKey(`${section._key}-video`, taken),
        videoUrl,
        ...(typeof videoTitle === "string" && { videoTitle }),
      },
    ]
  })
}
