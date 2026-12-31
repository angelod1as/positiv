import { describe, expect, it } from "vitest"
import type { PageContent } from "~/business/cms/content.schema"
import { homepageCopy } from "~/copy/homepage"
import { paragraph } from "~/test/page-documents"
import { renderWithRouter, screen, waitFor } from "~/test/test-utils"
import { OverlayProvider } from "../overlay/overlay-provider"
import { Founders } from "./founders"

type Bio = PageContent["founders"]["people"][number]["bio"]

const content: PageContent["founders"] = {
  title: "Quem organiza",
  people: [
    {
      _id: "person-bia",
      name: "Bia Souza",
      pronouns: "ela/dela",
      instagram: "bia.souza",
      bio: paragraph("Bio da Bia.") as Bio,
      photo: {
        url: "https://cdn.sanity.io/images/p/d/bia.jpg?w=320&h=320",
        alt: "Bia sorrindo",
        width: 320,
        height: 320,
      },
    },
  ],
}

describe("Founders", () => {
  it("renders each founder's photo, name, pronouns and bio", () => {
    renderWithRouter(<Founders content={content} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Quem organiza" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { level: 3, name: "Bia Souza" }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(homepageCopy.founders.pronounsLabel("ela/dela")),
    ).toBeInTheDocument()
    expect(screen.getByText("Bio da Bia.")).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Bia sorrindo" })).toHaveAttribute(
      "src",
      content.people[0].photo.url,
    )
  })

  it("draws the photo with the card's corners, not as a round avatar", () => {
    renderWithRouter(<Founders content={content} />)

    const photo = screen.getByRole("img", { name: "Bia sorrindo" })
    expect(photo).toHaveClass("rounded-card")
    expect(photo).not.toHaveClass("rounded-full")
  })

  it("links the Instagram by its handle, in a new tab", () => {
    renderWithRouter(<Founders content={content} />)

    const link = screen.getByRole("link", { name: "@bia.souza" })
    expect(link).toHaveAttribute("href", "https://instagram.com/bia.souza")
    expect(link).toHaveAttribute("target", "_blank")
  })

  it("marks the photo and the Instagram for click-to-edit in draft mode", async () => {
    renderWithRouter(
      <OverlayProvider pageId="page-1" studioUrl="https://positiv.sanity.studio">
        <Founders content={content} />
      </OverlayProvider>,
    )

    await waitFor(() => {
      expect(
        screen.getByRole("img", { name: "Bia sorrindo" }).getAttribute("data-sanity"),
      ).toContain("path=photo")
    })
    expect(
      screen.getByRole("link", { name: "@bia.souza" }).getAttribute("data-sanity"),
    ).toContain("path=instagram")
  })
})
