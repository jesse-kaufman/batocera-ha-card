/** @file HomeAssistant card-related utility functions. */

import type { BatoceraCardConfig, BatoceraSensor } from "../types"

export const getCardPicture = (s: BatoceraSensor | undefined): string | null => {
  if (!s) return null
  const pic = s.attributes.entity_picture as string | undefined
  const url = pic ?? (s.state && (s.state.startsWith("http") || s.state.startsWith("/")) ? s.state : null)
  if (!url) return null
  const cacheBust = Date.parse(s.last_updated ?? "") || 0
  return `${url}${url.includes("?") ? "&" : "?"}_=${cacheBust}`
}

export const validateConfig = (config: BatoceraCardConfig) => {
  if (!config?.entities) throw new Error("An `entities:` block is required")
  if (!config.entities.state) throw new Error("`entities.state` is required")
}
