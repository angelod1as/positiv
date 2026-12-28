import { useEffect } from "react"
import { UMAMI_UNMEASURED } from "~/lib/analytics/admin-pages"
import { UMAMI_RECORDER_PATH } from "~/lib/analytics/recorder"

const reloadPage = () => window.location.reload()
// Marks the tab as reloaded once, so a recorder that comes back anyway (a
// cached page, an extension) cannot send it into a loop.
const RELOADED = "positivUnmeasuredReload"

function storage() {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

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
    if (measured) {
      storage()?.removeItem(RELOADED)
      return
    }
    if (!document.querySelector(`script[src$="${UMAMI_RECORDER_PATH}"]`)) return
    if (storage()?.getItem(RELOADED)) return
    storage()?.setItem(RELOADED, "1")
    reload()
  }, [measured, reload])
}
