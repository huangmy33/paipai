import type { DayRecord } from '../types'

export function isJournalSaved(
  record: Pick<DayRecord, 'moodNote' | 'journalPhotos'>,
): boolean {
  return record.moodNote.trim().length > 0 || record.journalPhotos.length > 0
}

export const MAX_JOURNAL_PHOTOS = 4
