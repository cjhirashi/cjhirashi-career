import type { WeeklySearchMetrics } from '@/types/career'

/** One week of the trend, with the weeks that have no record kept at zero. */
export interface TrendWeek {
  weekStart: string
  applications: number
  responses: number
  interviews: number
  offers: number
  rejections: number
  /** false when no row of the view falls in this week; its zeros are fill, not data. */
  hasRecord: boolean
}

const DAY_MS = 86_400_000

/** Monday (UTC) of the week that contains `date`, as yyyy-mm-dd. Weeks start on Monday. */
export function mondayOf(date: Date): string {
  const daysSinceMonday = (date.getUTCDay() + 6) % 7
  const monday = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday)
  return new Date(monday).toISOString().slice(0, 10)
}

/** The last `count` Monday dates, oldest first, ending with the week of `now`. */
export function lastWeekStarts(count: number, now: Date = new Date()): string[] {
  const currentMonday = new Date(`${mondayOf(now)}T00:00:00Z`)
  const starts: string[] = []
  for (let i = count - 1; i >= 0; i -= 1) {
    starts.push(new Date(currentMonday.getTime() - i * 7 * DAY_MS).toISOString().slice(0, 10))
  }
  return starts
}

/**
 * Lines up the view's rows with the calendar: each row goes to the Monday of
 * its week (rows that share a week are added together), and every week in the
 * window appears, with zeros when there is no record.
 */
export function fillWeeks(
  weekly: WeeklySearchMetrics[] | undefined,
  count: number,
  now: Date = new Date(),
): TrendWeek[] {
  const byWeek = new Map<string, TrendWeek>()
  for (const start of lastWeekStarts(count, now)) {
    byWeek.set(start, {
      weekStart: start,
      applications: 0,
      responses: 0,
      interviews: 0,
      offers: 0,
      rejections: 0,
      hasRecord: false,
    })
  }
  for (const row of weekly ?? []) {
    if (!row.week_start) continue
    const key = mondayOf(new Date(row.week_start))
    const bucket = byWeek.get(key)
    if (!bucket) continue
    bucket.applications += row.applications_sent
    bucket.responses += row.responses_received
    bucket.interviews += row.interviews_scheduled
    bucket.offers += row.offers
    bucket.rejections += row.rejections
    bucket.hasRecord = true
  }
  return Array.from(byWeek.values())
}
