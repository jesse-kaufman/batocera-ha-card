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
  const mins = Math.floor((ms * 1000) / 60)
  if (mins < 1) return "just now"
  // oxlint-disable-next-line no-magic-numbers
  if (mins < 60) return `${mins}m`
  // oxlint-disable-next-line no-magic-numbers
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}

/**
 * Gets elapsed time since `start` as a formatted string.
 *
 * @param start Start time as string.
 * @returns Formatted elapsed time since `gameStart`.
 */
export const formatElapsedTime = (start: Date | string | null): string | null => {
  const t = start instanceof Date ? start.getMilliseconds() : Date.parse(start ?? "")
  return Number.isNaN(t) ? null : formatDuration(Date.now() - t)
}
