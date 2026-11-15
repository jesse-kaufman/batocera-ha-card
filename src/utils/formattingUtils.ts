/** @file Formatting utility functions. */

/**
 * Capitalizes first letter of string.
 *
 * @param string String to process.
 * @returns String with first letter capitalized.
 */
export const toUpperFirst = (string: string): string => `${string.charAt(0).toUpperCase()}${string.slice(1)}`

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
