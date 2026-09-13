/** @file HomeAssistant card-related utility functions. */

import { mdiPlay, mdiRestart, mdiSetTopBox } from "@mdi/js"
import { addCacheBust, isUrl } from "./urlUtils"
import type { BatoceraCardConfig, BatoceraSensor, HomeAssistant, SystemState } from "../types"

export const validateConfig = (config: BatoceraCardConfig): void => {
  if (config.entities == null) throw new Error("An `entities:` block is required")
  if (!config.entities.state) throw new Error("`entities.state:` is required")
  if (config.buttons == null) throw new Error("A `buttons:` block is required")
}

/**
 * Gets URL for picture to use in card.
 *
 * @param sensor Sensor to use for card picture.
 * @returns URL to use for card picture.
 */
export const getCardPictureUrl = (sensor: BatoceraSensor | undefined): string | null => {
  if (!sensor) throw new Error("Sensor not defined")
  const url = sensor.attributes.entity_picture ?? (isUrl(sensor.state) ? sensor.state : null)
  console.log("entity_picture", sensor.attributes.entity_picture)
  console.log(isUrl(sensor.state))
  console.log("url", url)
  return url == null ? null : addCacheBust(url, sensor.last_updated)
}

export const formatDuration = (ms: number): string => {
  // oxlint-disable-next-line no-magic-numbers
  const mins = Math.floor((ms * 1000) / 60)
  if (mins < 1) return "just now"
  // oxlint-disable-next-line no-magic-numbers
  if (mins < 60) return `${mins}m`
  // oxlint-disable-next-line no-magic-numbers
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}

export const getStateIcon = (state: SystemState): string => {
  if (state === "Playing") return mdiPlay
  if (state === "Rebooting") return mdiRestart
  return mdiSetTopBox
}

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

export const runAction = (hass: HomeAssistant | undefined, button: string | undefined): void => {
  if (button == null) throw new Error(`Button not found: ${button}`)
  void hass?.callService("button", "press", { entity_id: button })
}
