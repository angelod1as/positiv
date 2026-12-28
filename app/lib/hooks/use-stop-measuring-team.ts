import { useEffect } from "react"
import { UMAMI_UNMEASURED } from "~/lib/analytics/admin-pages"

const reloadPage = () => window.location.reload()

/**
 * The server leaves Umami's scripts off every page for a team member, but a
 * visit that started signed out already loaded them, and client-side
 * navigation never unloads a script. The flag makes the tracker's
 * before-send hook refuse everything. The recorder behind replays and
 * heatmaps honours no hook, so when it is running the page reloads once, and
 * the fresh load comes without it.
 */
export function useStopMeasuringTeam(
  measured: boolean,
  reload: () => void = reloadPage,
) {
  useEffect(() => {
    const flags = window as unknown as Record<string, unknown>
    flags[UMAMI_UNMEASURED] = !measured
    if (measured) return
    if (document.querySelector("script[src$='/recorder.js']")) reload()
  }, [measured, reload])
}
