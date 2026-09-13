/** @file HomeAssistant card-related utility functions. */

import { mdiPlay, mdiRestart, mdiSetTopBox } from "@mdi/js"
import { addCacheBust, isUrl } from "./urlUtils"
import type { BatoceraCardConfig, BatoceraStateSensor, HomeAssistant, SystemState } from "../types"

/**
 * Validates card configuration.
 *
 * @param config Configuration to validate.
 * @throws If required items are missing.
 */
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
export const getCardPictureUrl = (sensor: BatoceraStateSensor | null): string | null => {
  if (!sensor) throw new Error("Sensor not defined")
  const url = sensor.attributes.entity_picture ?? (isUrl(sensor.state) ? sensor.state : null)
  console.log("entity_picture", sensor.attributes.entity_picture)
  console.log(isUrl(sensor.state))
  console.log("url", url)
  return url == null ? null : addCacheBust(url, sensor.last_updated)
}

/**
 * Gets Material Design icon for given system state.
 *
 * @param state System state for lookup.
 * @returns Material Design icon as a path string.
 */
export const getStateIcon = (state: SystemState): string => {
  if (state === "Playing") return mdiPlay
  if (state === "Rebooting") return mdiRestart
  return mdiSetTopBox
}

/**
 * Runs action for a button press.
 *
 * @param hass Home Assistant object.
 * @param button Button pressed.
 */
export const runAction = (hass: HomeAssistant | undefined, button: string | undefined): void => {
  if (button == null) throw new Error(`Button not found: ${button}`)
  void hass?.callService("button", "press", { entity_id: button })
}
