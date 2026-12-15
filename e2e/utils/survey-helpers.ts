import { createSupabaseAdminClient } from './db-cleanup'
import { runEventTitle } from './run-context'

const HOUR_MS = 60 * 60 * 1000

export async function setSurveyEnabled(enabled: boolean): Promise<void> {
  const supabase = createSupabaseAdminClient()
  const { error } = await supabase
    .from('app_settings')
    .upsert({ id: true, survey_enabled: enabled })
  if (error) throw new Error(`Could not switch the survey: ${error.message}`)
}

/**
 * A party that ended a day ago, inside the five days its survey stays open,
 * with the person marked as having attended.
 */
export async function createEndedEventAttendedBy(
  profileId: string,
): Promise<{ id: string; title: string }> {
  const supabase = createSupabaseAdminClient()
  const end = new Date(Date.now() - 24 * HOUR_MS)

  const { data: event, error } = await supabase
    .from('events')
    .insert({
      title: runEventTitle(`Survey event ${Date.now()}`),
      event_status: 'Completed',
      event_type: 'regular',
      time_event_start: new Date(end.getTime() - 6 * HOUR_MS).toISOString(),
      time_event_end: end.toISOString(),
      location: 'Test Location',
      total_spots: 100,
    })
    .select('id, title')
    .single()
  if (error || !event) {
    throw new Error(`Failed to create the survey event: ${error?.message}`)
  }

  const { error: participantError } = await supabase
    .from('event_participants')
    .insert({
      event_id: event.id,
      profile_id: profileId,
      is_user_applied: true,
      application_status: 'finalised',
      attendance_status: 'attended',
    })
  if (participantError) {
    throw new Error(`Failed to mark the attendance: ${participantError.message}`)
  }

  return { id: event.id, title: event.title || '' }
}
