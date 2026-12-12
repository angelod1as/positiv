import { useFetcher } from "react-router"
import { Label } from "~/components/ui/label"
import { Switch } from "~/components/ui/switch"
import { surveySettingCopy as copy } from "~/copy/admin"

export function SurveySection({ enabled }: { enabled: boolean }) {
  const fetcher = useFetcher()

  return (
    <section className="flex flex-col gap-4">
      <h2>{copy.title}</h2>

      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="survey-enabled">{copy.enabledLabel}</Label>
          <p className="text-sm text-muted-foreground">{copy.enabledHelp}</p>
        </div>
        <Switch
          id="survey-enabled"
          checked={enabled}
          disabled={fetcher.state !== "idle"}
          onCheckedChange={(next) =>
            fetcher.submit(
              { intent: "set-survey", enabled: String(next) },
              { method: "POST" },
            )
          }
        />
      </div>
    </section>
  )
}
