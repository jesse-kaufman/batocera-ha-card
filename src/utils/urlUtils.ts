/** @file URL-related utility functions. */

/**
 * Appends cache buster to URL.
 *
 * @param url URL to append cache buster to.
 * @param lastUpdated Last updated timestamp as a string.
 * @returns URL with cache buster appended.
 */
export const addCacheBust = (url: string, lastUpdated: string): string => {
  const cacheBust = Date.parse(lastUpdated) || 0
  return `${url}${url.includes("?") ? "&" : "?"}_=${cacheBust}`
}

/**
 * Checks if string matches basic URL shape.
 *
 * @param str String to check.
 * @returns True if string starts with "http" or "/".
 */
export const isUrl = (str: string): boolean => str.startsWith("http") || str.startsWith("/")
