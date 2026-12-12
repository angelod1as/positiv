import { describe, expect, it } from "vitest"
import { render, within } from "~/test/test-utils"
import { ProportionBar } from "./proportion-bar"

const format = (value: number) => `R$ ${value}`

const parts = [
  { key: "bar", label: "Bar", value: 60 },
  { key: "venue", label: "Espaço", value: 35, highlight: true },
  { key: "tips", label: "Gorjetas", value: 5 },
]

const segments = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>("[data-part]"))

const legend = (container: HTMLElement, where: "beside" | "below") =>
  container.querySelector<HTMLElement>(`[data-legend="${where}"]`)

describe("ProportionBar", () => {
  it("sizes each part by its share of the whole", () => {
    const { container } = render(<ProportionBar parts={parts} format={format} />)

    expect(segments(container).map((part) => part.style.flexBasis)).toEqual([
      "60%",
      "35%",
      "5%",
    ])
  })

  it("colours the parts in palette order and the highlight in its own colour", () => {
    const { container } = render(<ProportionBar parts={parts} format={format} />)

    expect(
      segments(container).map((part) => part.style.backgroundColor),
    ).toEqual(["var(--chart-1)", "var(--chart-highlight)", "var(--chart-3)"])
  })

  it("writes each segment's label in the text colour paired with its colour", () => {
    const { container } = render(<ProportionBar parts={parts} format={format} />)

    expect(segments(container).map((part) => part.style.color)).toEqual([
      "var(--chart-1-foreground)",
      "var(--chart-highlight-foreground)",
      "var(--chart-3-foreground)",
    ])
  })

  it("names each part and its value on hover", () => {
    const { container } = render(<ProportionBar parts={parts} format={format} />)

    expect(segments(container).map((part) => part.title)).toEqual([
      "Bar: R$ 60",
      "Espaço: R$ 35",
      "Gorjetas: R$ 5",
    ])
  })

  it("writes a part of 8% or more inside its segment", () => {
    const { container } = render(<ProportionBar parts={parts} format={format} />)
    const [bar, venue] = segments(container)

    expect(within(bar).getByText("Bar")).toBeInTheDocument()
    expect(within(bar).getByText("R$ 60")).toBeInTheDocument()
    expect(within(venue).getByText("Espaço")).toBeInTheDocument()
  })

  it("lists a part under 8% below the bar, with its colour and value", () => {
    const { container } = render(<ProportionBar parts={parts} format={format} />)
    const [, , tips] = segments(container)

    expect(tips).toBeEmptyDOMElement()
    const below = legend(container, "below")
    if (!below) throw new Error("no list below the bar")
    const item = within(below).getByRole("listitem")
    expect(item).toHaveTextContent("Gorjetas")
    expect(item).toHaveTextContent("R$ 5")
    expect(
      item.querySelector<HTMLElement>("[data-swatch]")?.style.backgroundColor,
    ).toBe("var(--chart-3)")
  })

  it("leaves the list below out when every part fits inside the bar", () => {
    const { container } = render(
      <ProportionBar
        parts={[
          { key: "a", label: "A", value: 1 },
          { key: "b", label: "B", value: 1 },
        ]}
        format={format}
      />,
    )

    expect(legend(container, "below")).toBeNull()
  })

  it("on a phone, lists every part beside the bar, level with its segment", () => {
    const { container } = render(<ProportionBar parts={parts} format={format} />)
    const beside = legend(container, "beside")
    if (!beside) throw new Error("no list beside the bar")
    const items = within(beside).getAllByRole("listitem")

    expect(items.map((item) => item.textContent)).toEqual([
      "Bar R$ 60",
      "Espaço R$ 35",
      "Gorjetas R$ 5",
    ])
    for (const item of items) {
      expect(item.lastElementChild?.lastElementChild).toHaveClass(
        "whitespace-nowrap",
      )
    }
    expect(items.map((item) => item.style.flexBasis)).toEqual(
      segments(container).map((part) => part.style.flexBasis),
    )
    expect(
      items.map(
        (item) =>
          item.querySelector<HTMLElement>("[data-swatch]")?.style
            .backgroundColor,
      ),
    ).toEqual(["var(--chart-1)", "var(--chart-highlight)", "var(--chart-3)"])
  })

  it("on a phone, shows the labels only beside the bar, not inside or below it", () => {
    const { container } = render(<ProportionBar parts={parts} format={format} />)
    const [bar] = segments(container)

    expect(legend(container, "beside")).toHaveClass("md:hidden")
    expect(legend(container, "below")).toHaveClass("hidden", "md:flex")
    expect(within(bar).getByText("Bar").parentElement).toHaveClass(
      "hidden",
      "md:contents",
    )
  })

  it("draws a negative part as nothing rather than breaking the whole", () => {
    const { container } = render(
      <ProportionBar
        parts={[
          { key: "a", label: "A", value: 3 },
          { key: "b", label: "B", value: -1 },
        ]}
        format={format}
      />,
    )

    expect(segments(container).map((part) => part.style.flexBasis)).toEqual([
      "100%",
      "0%",
    ])
  })
})
