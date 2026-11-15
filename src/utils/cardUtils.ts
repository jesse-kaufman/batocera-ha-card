/** @file HomeAssistant card-related utility functions. */

import type { BatoceraCardConfig, HomeAssistant } from "../types"

/** Service to call for each supported button entity domain. */
const BUTTON_SERVICES: Record<string, string> = {
  button: "press",
  script: "turn_on",
}

/**
 * Validates card configuration.
 *
 * @param config Configuration to validate.
 * @throws If required items are missing.
 */
export const validateConfig = (config: BatoceraCardConfig): void => {
  if (!config.entity) {
    const legacy = (config as { entities?: { state?: string } }).entities?.state
    throw new Error(
      legacy
        ? "`entities.state:` has moved to `entity:` (the main Batocera sensor)"
        : "`entity:` is required (the main Batocera sensor)"
    )
  }
}

/**
 * Runs action for a button press: presses a `button.*` entity or runs a `script.*`.
 *
 * @param hass Home Assistant object.
 * @param entityId Entity ID of button pressed.
 * @throws If the button isn't configured or its domain isn't supported.
 */
export const runAction = (hass: HomeAssistant | undefined, entityId: string | null | undefined): void => {
  if (entityId == null) throw new Error("Button not configured")
  const [domain = ""] = entityId.split(".")
  const service = BUTTON_SERVICES[domain]
  if (service == null) throw new Error(`Unsupported button entity: ${entityId}`)
  void hass?.callService(domain, service, { entity_id: entityId })
}
