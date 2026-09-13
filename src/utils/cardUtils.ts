/** @file HomeAssistant card-related utility functions. */

import type { BatoceraCardConfig, HomeAssistant } from "../types"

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
 * Runs action for a button press.
 *
 * @param hass Home Assistant object.
 * @param button Button pressed.
 */
export const runAction = (hass: HomeAssistant | undefined, button: string | undefined): void => {
  if (button == null) throw new Error(`Button not found: ${button}`)
  void hass?.callService("button", "press", { entity_id: button })
}
