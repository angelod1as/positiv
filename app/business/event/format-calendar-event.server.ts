import ical, { ICalAlarmType, ICalCalendarMethod } from "ical-generator"
import type { Event } from "~types/database/entities.types"
import { participantCopy } from "~/copy/participant"
import { POSITIV_EMAIL, POSITIV_URL } from "~/lib/constants/constants"

export const formatCalendarEvent = async (event: Event) => {
  const { time_event_start, time_event_end, location, title, emoji } = event
  if (!time_event_start || !time_event_end || !title) return

  const calendar = ical({ name: "convite" })
  calendar.method(ICalCalendarMethod.REQUEST)

  const startTime = new Date(time_event_start)
  const endTime = new Date(time_event_end)

  // UTC, not a TZID: a TZID with no VTIMEZONE block left each calendar app to
  // guess the offset, and some put the party at the wrong hour.
  const calendarEvent = calendar.createEvent({
    start: startTime,
    end: endTime,
    summary: `${emoji} ${title}`,
    description: participantCopy.calendar.icsDescription,
    location: location || null,
    organizer: {
      name: "Positiv Party",
      email: POSITIV_EMAIL,
    },
    url: POSITIV_URL,
  })

  calendarEvent.createAlarm({ type: ICalAlarmType.email, trigger: 1800 })
  calendarEvent.createAlarm({ type: ICalAlarmType.display, trigger: 300 })

  return calendar
}
