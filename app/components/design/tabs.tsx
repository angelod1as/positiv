import * as TabsPrimitive from "@radix-ui/react-tabs"
import type { ReactNode } from "react"

type Tab = {
  value: string
  label: ReactNode
  content: ReactNode
  disabled?: boolean
}

type TabsProps = {
  /** What the tabs choose between, for a screen reader. */
  label: string
  tabs: Tab[]
  defaultValue?: string
  value?: string
  onValueChange?: (value: string) => void
}

/**
 * Views of one place, one in sight. The chosen tab is in ink with a thick
 * bar under it; the others in `soft`. The arrows move between tabs and show
 * each at once.
 */
export function Tabs({ label, tabs, defaultValue, value, onValueChange }: TabsProps) {
  return (
    <TabsPrimitive.Root
      defaultValue={defaultValue ?? tabs.find((tab) => !tab.disabled)?.value}
      value={value}
      onValueChange={onValueChange}
      className="flex flex-col gap-6"
    >
      <TabsPrimitive.List
        aria-label={label}
        className="flex gap-2 overflow-x-auto border-b-2 border-line"
      >
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger
            key={tab.value}
            value={tab.value}
            disabled={tab.disabled}
            className={[
              "-mb-0.5 min-h-11 shrink-0 cursor-pointer border-b-4 border-transparent px-3 text-body font-bold whitespace-nowrap text-soft",
              "motion-safe:transition-colors not-disabled:hover:text-acc",
              "data-[state=active]:border-ink data-[state=active]:text-ink",
              "disabled:cursor-not-allowed disabled:font-normal",
            ].join(" ")}
          >
            {tab.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {tabs.map((tab) => (
        <TabsPrimitive.Content key={tab.value} value={tab.value}>
          {tab.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  )
}
