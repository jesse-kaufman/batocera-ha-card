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
  if (config.aspect_ratio != null && !["4:3", "16:9"].includes(config.aspect_ratio)) {
    throw new Error('`aspect_ratio:` must be "4:3" or "16:9"')
  }
}

/**
 * Runs action for a button press: presses a `button.*` entity or runs a `script.*`.
 *
 * @param hass Home Assistant object.
 * @param entityId Entity ID of button pressed.
 * @throws If the button isn't configured, its domain isn't supported, or the service call fails.
 */
export const runAction = async (hass: HomeAssistant, entityId: string | null | undefined): Promise<void> => {
  if (entityId == null) throw new Error("Button isn't configured")
  const [domain = ""] = entityId.split(".")
  const service = BUTTON_SERVICES[domain]
  if (service == null) throw new Error(`Unsupported button entity: ${entityId} (use button.* or script.*)`)
  await hass.callService(domain, service, { entity_id: entityId })
}

/**
 * Shows a toast in Home Assistant's UI.
 *
 * @param element Element to fire the event from; must be connected to the page.
 * @param message Message to show.
 */
export const notify = (element: HTMLElement, message: string): void => {
  element.dispatchEvent(
    new CustomEvent("hass-notification", { detail: { message }, bubbles: true, composed: true })
  )
}
