/** @file HomeAssistant card-related utility functions. */

import type { AspectRatio, BatoceraCardConfig, HomeAssistant } from "../types"

/** Service to call for each supported button entity domain. */
const BUTTON_SERVICES: Record<string, string> = {
  button: "press",
  script: "turn_on",
}

/** HA theme color names; each has a `--<name>-color` CSS variable. */
const THEME_COLORS = new Set([
  "primary",
  "accent",
  "red",
  "pink",
  "purple",
  "deep-purple",
  "indigo",
  "blue",
  "light-blue",
  "cyan",
  "teal",
  "green",
  "light-green",
  "lime",
  "yellow",
  "amber",
  "orange",
  "deep-orange",
  "brown",
  "light-grey",
  "grey",
  "dark-grey",
  "blue-grey",
  "black",
  "white",
  "disabled",
])

/**
 * Gets the screen's aspect ratio: the one configured, or the theme's default (16:9 for modern, 4:3
 * for retro).
 *
 * @param config Card configuration.
 * @returns "16:9" or "4:3".
 */
export const getAspectRatio = (config: BatoceraCardConfig | undefined): AspectRatio =>
  config?.aspect_ratio ?? (config?.theme === "modern" ? "16:9" : "4:3")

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
  if (config.theme != null && !["retro", "modern"].includes(config.theme)) {
    throw new Error('`theme:` must be "retro" or "modern"')
  }
  if (config.grid_color != null && typeof config.grid_color !== "string") {
    throw new Error("`grid_color:` must be a color name or CSS color")
  }
}

/**
 * Converts a color from HA's color dropdown to CSS, the way HA does: theme color names become
 * their CSS variable, anything else is used as is.
 *
 * @param color Theme color name or CSS color.
 * @returns Color to use in CSS, e.g. `var(--red-color)`.
 */
export const toCssColor = (color: string): string =>
  THEME_COLORS.has(color) ? `var(--${color}-color)` : color

/**
 * Runs action for a button press: presses a `button.*` entity or runs a `script.*`.
 *
 * @param hass Home Assistant object.
 * @param entityId Entity ID of button pressed.
 * @throws If the button isn't configured, its domain isn't supported, or the service call fails.
 */
export const runAction = async (
  hass: HomeAssistant,
  entityId: string | null | undefined
): Promise<void> => {
  if (entityId == null) throw new Error("Button isn't configured")
  const [domain = ""] = entityId.split(".")
  const service = BUTTON_SERVICES[domain]
  if (service == null) {
    throw new Error(`Unsupported button entity: ${entityId} (use button.* or script.*)`)
  }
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

/**
 * Stops an event from the card's dialog reaching the page. Events from ha-dialog bubble out of the
 * card, and when the card is inside another dialog, such as the preview in HA's card editor, that
 * dialog would take them as its own: closing this one would close it too.
 *
 * @param event Dialog event.
 */
export const stopPropagation = (event: Event): void => {
  event.stopPropagation()
}
