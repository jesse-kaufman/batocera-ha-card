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
 * Formats last session as human-readable string.
 *
 * @param lastStart Last game start time.
 * @param lastEnd Last game end time.
 * @param language Locale information from Home Assistant.
 * @returns Formatted last session string.
 */
export const formatLastSession = (
  lastStart: string | undefined,
  lastEnd: string | undefined,
  language: string | undefined
): string | null => {
  const start = Date.parse(lastStart ?? "")
  const end = Date.parse(lastEnd ?? "")
  if (Number.isNaN(end)) return null
  const when = new Date(end).toLocaleString(language, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
  if (Number.isNaN(start) || end < start) return when
  return `${when} · ${formatDuration(end - start)}`
}

/**
 * Gets elapsed time since `start` as a formatted string.
 *
 * @param start Start time as string.
 * @returns Formatted elapsed time since `gameStart`.
 */
export const formatElapsedTime = (start: string | null): string | null => {
  const t = Date.parse(start ?? "")
  return Number.isNaN(t) ? null : formatDuration(Date.now() - t)
}
