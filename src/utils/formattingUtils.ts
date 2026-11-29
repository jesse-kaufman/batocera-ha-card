/** @file Formatting utility functions. */

/** Words written in capitals when turning a snake_case key into a label. */
const ACRONYMS = new Set([
  "cpu",
  "gpu",
  "ip",
  "os",
  "ram",
  "bios",
  "ssd",
  "hdd",
  "usb",
  "mac",
  "id",
])

const MS_PER_DAY = 86_400_000
const MHZ_PER_GHZ = 1000
const MB_PER_GB = 1024

/**
 * Gets local midnight at the start of a date's day.
 *
 * @param date Date to get the start of.
 * @returns Midnight, in milliseconds since the epoch.
 */
const startOfDay = (date: Date): number =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/**
 * Gets the number of calendar days from a date to today (0 for today, 1 for yesterday).
 *
 * @param date Date to compare.
 * @returns Days before today; negative for future dates.
 */
const daysAgo = (date: Date): number =>
  Math.round((startOfDay(new Date()) - startOfDay(date)) / MS_PER_DAY)

/**
 * Capitalizes first letter of string.
 *
 * @param string String to process.
 * @returns String with first letter capitalized.
 */
export const toUpperFirst = (string: string): string =>
  `${string.charAt(0).toUpperCase()}${string.slice(1)}`

/**
 * Parses an optional timestamp attribute.
 *
 * @param value Timestamp string, or undefined.
 * @returns Date, or null if missing or invalid.
 */
export const toDate = (value: string | undefined): Date | null => {
  const date = value == null ? null : new Date(value)
  return date == null || Number.isNaN(date.getTime()) ? null : date
}

/**
 * Formats a duration.
 *
 * @param ms Duration to format (in milliseconds).
 * @returns Formatted duration.
 */
export const formatDuration = (ms: number): string => {
  // oxlint-disable-next-line no-magic-numbers
  const mins = Math.floor(ms / 60_000)
  if (mins < 1) return "just now"
  // oxlint-disable-next-line no-magic-numbers
  if (mins < 60) return `${mins}m`
  // oxlint-disable-next-line no-magic-numbers
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}

/**
 * Formats uptime since a boot time in its largest unit: days, hours, or minutes.
 *
 * @param bootTime When the host booted.
 * @returns Formatted uptime (e.g. "12d"), or null if `bootTime` is invalid or in the future.
 */
export const formatUptime = (bootTime: Date | null): string | null => {
  const ms = bootTime == null ? Number.NaN : Date.now() - bootTime.getTime()
  if (!Number.isFinite(ms) || ms < 0) return null
  // oxlint-disable-next-line no-magic-numbers
  const mins = Math.floor(ms / 60_000)
  // oxlint-disable-next-line no-magic-numbers
  if (mins >= 1440) return `${Math.floor(mins / 1440)}d`
  // oxlint-disable-next-line no-magic-numbers
  if (mins >= 60) return `${Math.floor(mins / 60)}h`
  return `${mins}m`
}

/**
 * Gets elapsed time since `start` as a formatted string.
 *
 * @param start Start time as string.
 * @returns Formatted elapsed time since `gameStart`.
 */
export const formatElapsedTime = (start: Date | string | null): string | null => {
  const t = start instanceof Date ? start.getTime() : Date.parse(start ?? "")
  return Number.isNaN(t) ? null : formatDuration(Date.now() - t)
}

/**
 * Turns a snake_case key into a label, e.g. `cpu_max_frequency` into "CPU max frequency".
 *
 * @param key Host info attribute name, e.g. `cpu_model`.
 * @returns Human-readable label, e.g. "CPU model".
 */
export const keyToLabel = (key: string): string =>
  toUpperFirst(
    key
      .split("_")
      .map((word) => (ACRONYMS.has(word) ? word.toUpperCase() : word))
      .join(" ")
  )

/**
 * Formats a length of time given in seconds, e.g. "6h 42m", or "< 1m" for under a minute.
 *
 * @param seconds Length of time, in seconds.
 * @returns Formatted length of time.
 */
export const formatSeconds = (seconds: number): string =>
  // oxlint-disable-next-line no-magic-numbers
  seconds < 60 ? "< 1m" : formatDuration(seconds * 1000)

/**
 * Formats a date as a day relative to today: "Today", "Yesterday", a weekday within the last week,
 * or the date.
 *
 * @param date Date to format.
 * @returns Formatted day.
 */
export const formatDay = (date: Date): string => {
  const days = daysAgo(date)
  if (days === 0 || days === 1) {
    return toUpperFirst(
      new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(-days, "day")
    )
  }
  // oxlint-disable-next-line no-magic-numbers
  if (days > 1 && days < 7) return date.toLocaleDateString(undefined, { weekday: "long" })
  return date.toLocaleDateString(undefined, { dateStyle: "medium" })
}

/**
 * Formats a date as a day relative to today plus the time, e.g. "Today 20:31".
 *
 * @param date Date to format.
 * @returns Formatted day and time.
 */
export const formatDayTime = (date: Date): string =>
  `${formatDay(date)} ${date.toLocaleTimeString(undefined, { timeStyle: "short" })}`

/**
 * Formats a CPU frequency from `batocera-info` (e.g. "4966 MHz") in GHz when it's at least 1 GHz.
 *
 * @param value Frequency as reported, e.g. "4966 MHz".
 * @returns Frequency in GHz (e.g. "5.0 GHz"), or the value as reported when it isn't in MHz.
 */
export const formatFrequency = (value: string): string => {
  const mhz = Number(/^(?<mhz>\d+(?:\.\d+)?)\s*MHz$/iu.exec(value.trim())?.groups?.mhz)
  return Number.isFinite(mhz) && mhz >= MHZ_PER_GHZ
    ? `${(mhz / MHZ_PER_GHZ).toFixed(1)} GHz`
    : value
}

/**
 * Formats a memory size in MB, in GB when it's at least 1 GB.
 *
 * @param mb Size in MB (1024-based, as Batocera2MQTT reports it).
 * @returns Size, e.g. "512 MB" or "23.4 GB".
 */
export const formatMemory = (mb: number): string =>
  mb >= MB_PER_GB ? `${(mb / MB_PER_GB).toFixed(1)} GB` : `${Math.round(mb)} MB`
