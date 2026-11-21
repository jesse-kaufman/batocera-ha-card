/** @file Visual editor schema and stub config for the card picker. */

import { validateConfig } from "./cardUtils"
import type {
  BatoceraCardConfig,
  ButtonConfigKey,
  ConfigForm,
  EntityConfigKey,
  HomeAssistant,
} from "../types"

/** Domain each entity override must be in. */
const OVERRIDE_DOMAINS: Record<EntityConfigKey, string> = {
  current_game: "sensor",
  selected_game: "sensor",
  platform: "sensor",
  controller_count: "sensor",
  current_game_cover: "image",
  current_platform_logo: "image",
  selected_game_cover: "image",
  screensaver_image: "image",
  game_backdrop: "image",
  screenshot: "image",
  cpu_load: "sensor",
  memory_used: "sensor",
  data_free_space: "sensor",
  temperature: "sensor",
}

const BUTTON_KEYS: ButtonConfigKey[] = ["quit", "shutdown", "reboot"]

const LABELS: Record<string, string> = {
  entity: "Batocera sensor",
  name: "Name",
  aspect_ratio: "Screen aspect ratio",
  current_game: "Current game",
  selected_game: "Selected game",
  platform: "Platform",
  controller_count: "Controller count",
  current_game_cover: "Current game cover",
  current_platform_logo: "Platform logo",
  selected_game_cover: "Selected game cover",
  screensaver_image: "Screensaver image",
  game_backdrop: "Game backdrop",
  screenshot: "Screenshot",
  cpu_load: "CPU load",
  memory_used: "Memory used",
  data_free_space: "Data partition free space",
  temperature: "Temperature",
  quit: "Quit game",
  shutdown: "Shutdown",
  reboot: "Restart",
}

const HELPERS: Record<string, string> = {
  entity: "Main sensor. With Batocera2MQTT, images, stats and buttons are found on its device.",
  current_game: "Used in place of the Batocera sensor's attribute",
  selected_game: "Used in place of the Batocera sensor's attribute",
  platform: "Used in place of the Batocera sensor's attribute",
  controller_count: "Used in place of the Batocera sensor's attribute",
}

/**
 * Builds the visual editor: the main sensor and name, then collapsed sections for entity and button
 * overrides. Invalid configs fall back to the YAML editor with the validation message.
 *
 * @returns Visual editor definition.
 */
export const getConfigForm = (): ConfigForm => ({
  schema: [
    { name: "entity", required: true, selector: { entity: { filter: { domain: "sensor" } } } },
    { name: "name", selector: { text: {} } },
    {
      name: "aspect_ratio",
      selector: {
        select: {
          mode: "dropdown",
          options: [
            { value: "4:3", label: "4:3" },
            { value: "16:9", label: "16:9" },
          ],
        },
      },
    },
    {
      type: "expandable",
      name: "entities",
      title: "Entity overrides",
      icon: "mdi:swap-horizontal",
      schema: Object.entries(OVERRIDE_DOMAINS).map(([name, domain]) => ({
        name,
        selector: { entity: { filter: { domain } } },
      })),
    },
    {
      type: "expandable",
      name: "buttons",
      title: "Button overrides",
      icon: "mdi:gesture-tap-button",
      schema: BUTTON_KEYS.map((name) => ({
        name,
        selector: { entity: { filter: { domain: ["button", "script"] } } },
      })),
    },
  ],
  computeLabel: ({ name }) => LABELS[name],
  computeHelper: ({ name }) => HELPERS[name],
  assertConfig: validateConfig,
})

/**
 * Builds the config used when the card is added from the card picker, using the first Batocera2MQTT main
 * sensor found (recognized by its attributes).
 *
 * @param hass Home Assistant instance.
 * @returns Stub card config; `entity` is empty when no Batocera2MQTT sensor is found.
 */
export const getStubConfig = (hass: HomeAssistant): Omit<BatoceraCardConfig, "type"> => {
  const main = Object.values(hass.states).find(
    (stateObj) =>
      stateObj.entity_id.startsWith("sensor.") &&
      "screensaver" in stateObj.attributes &&
      "connected_controllers" in stateObj.attributes
  )
  return { entity: main?.entity_id ?? "" }
}
