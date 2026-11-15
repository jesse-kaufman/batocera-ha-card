/** @file Resolves the card's entities from config overrides and the main sensor's device. */

import type {
  BatoceraCardConfig,
  ButtonConfigKey,
  EntityConfigKey,
  HomeAssistant,
  ResolvedEntityIds,
  SystemStateEntity,
} from "../types"

/** How a Batocera2MQTT entity is recognized on the main sensor's device: its domain and entity ID suffix. */
interface Matcher {
  domain: string
  suffix: RegExp
}

/**
 * Batocera2MQTT entities found on the main sensor's device, by config key. Basic values (current game,
 * selected game, platform, controller count) aren't listed: they come from the main sensor's attributes
 * unless overridden.
 */
const MATCHERS: Partial<Record<EntityConfigKey | ButtonConfigKey, Matcher>> = {
  current_game_cover: { domain: "image", suffix: /_current_game_cover$/u },
  current_platform_logo: { domain: "image", suffix: /_selected_platform_logo$/u },
  selected_game_cover: { domain: "image", suffix: /_selected_game_cover$/u },
  screensaver_image: { domain: "image", suffix: /_screensaver_game_cover$/u },
  cpu_load: { domain: "sensor", suffix: /_cpu_load$/u },
  memory_used: { domain: "sensor", suffix: /_memory_used$/u },
  data_free_space: { domain: "sensor", suffix: /_data_free_space$/u },
  temperature: { domain: "sensor", suffix: /_temperature_\w+$/u },
  quit: { domain: "button", suffix: /_quit$/u },
  shutdown: { domain: "button", suffix: /_shutdown$/u },
  reboot: { domain: "button", suffix: /_reboot$/u },
}

const ENTITY_KEYS: EntityConfigKey[] = [
  "current_game",
  "selected_game",
  "platform",
  "controller_count",
  "current_game_cover",
  "current_platform_logo",
  "selected_game_cover",
  "screensaver_image",
  "cpu_load",
  "memory_used",
  "data_free_space",
  "temperature",
]

const BUTTON_KEYS: ButtonConfigKey[] = ["quit", "shutdown", "reboot"]

/** States meaning an override entity has no value. */
const NO_VALUE_STATES = new Set(["unavailable", "unknown"])

/**
 * Gets IDs of enabled entities on the same device as the main sensor.
 *
 * @param hass Home Assistant instance.
 * @param mainEntityId Main sensor's entity ID.
 * @returns Sibling entity IDs, or an empty list when the main sensor has no device.
 */
const getDeviceEntityIds = (hass: HomeAssistant, mainEntityId: string): string[] => {
  const deviceId = hass.entities?.[mainEntityId]?.device_id
  if (deviceId == null) return []
  return Object.values(hass.entities ?? {})
    .filter((entry) => entry.device_id === deviceId && entry.entity_id in hass.states)
    .map((entry) => entry.entity_id)
}

/**
 * Finds the entity on the main sensor's device for a config key. When several match (e.g. temperature
 * sensors), the alphabetically first is used, so the choice is stable.
 *
 * @param key Config key.
 * @param deviceEntityIds Entity IDs on the main sensor's device.
 * @returns Entity ID, or null when not found or the key isn't discoverable.
 */
const findOnDevice = (key: EntityConfigKey | ButtonConfigKey, deviceEntityIds: string[]): string | null => {
  const matcher = MATCHERS[key]
  if (matcher == null) return null
  const matches = deviceEntityIds.filter(
    (id) => id.startsWith(`${matcher.domain}.`) && matcher.suffix.test(id)
  )
  return matches.reduce<string | null>((first, id) => (first == null || id < first ? id : first), null)
}

/**
 * Resolves one entity ID: a non-blank override wins, otherwise the matching entity on the device.
 *
 * @param key Config key.
 * @param override Entity ID from the card config, if any.
 * @param deviceEntityIds Entity IDs on the main sensor's device.
 * @returns Entity ID, or null when not configured or found.
 */
const resolveId = (
  key: EntityConfigKey | ButtonConfigKey,
  override: string | undefined,
  deviceEntityIds: string[]
): string | null => {
  const id = override?.trim()
  if (id) return id
  return findOnDevice(key, deviceEntityIds)
}

/**
 * Reads an override entity's state.
 *
 * @param key Config key.
 * @param resolved Resolved entity IDs.
 * @param hass Home Assistant instance.
 * @returns State, or undefined when not configured, missing, or unavailable.
 */
const getOverrideValue = (
  key: EntityConfigKey,
  resolved: ResolvedEntityIds,
  hass: HomeAssistant
): string | undefined => {
  const id = resolved.entities[key]
  const state = id == null ? undefined : hass.states[id]?.state
  return state == null || NO_VALUE_STATES.has(state) ? undefined : state
}

/**
 * Resolves the card's entity IDs: an override from the card config wins, otherwise the matching entity on
 * the main sensor's device is used.
 *
 * @param hass Home Assistant instance.
 * @param config Card configuration.
 * @returns Resolved entity IDs; null for ones not configured or found.
 */
export const resolveEntityIds = (hass: HomeAssistant, config: BatoceraCardConfig): ResolvedEntityIds => {
  const deviceEntityIds = getDeviceEntityIds(hass, config.entity)

  return {
    entities: Object.fromEntries(
      ENTITY_KEYS.map((key) => [key, resolveId(key, config.entities?.[key], deviceEntityIds)])
    ) as ResolvedEntityIds["entities"],
    buttons: Object.fromEntries(
      BUTTON_KEYS.map((key) => [key, resolveId(key, config.buttons?.[key], deviceEntityIds)])
    ) as ResolvedEntityIds["buttons"],
  }
}

/**
 * Lists every resolved entity ID, for watching state changes.
 *
 * @param resolved Entity IDs from `resolveEntityIds`.
 * @returns Every entity and button ID that was found.
 */
export const listEntityIds = (resolved: ResolvedEntityIds): string[] =>
  [...Object.values(resolved.entities), ...Object.values(resolved.buttons)].filter(
    (id): id is string => id != null
  )

/**
 * Applies basic overrides (current game, selected game, platform, controller count) to the main sensor:
 * each overridden value is read from its entity's state in place of the main sensor's attribute.
 * Overrides whose entity is missing or unavailable are ignored.
 *
 * @param main Main sensor.
 * @param resolved Resolved entity IDs.
 * @param hass Home Assistant instance.
 * @returns Main sensor with overridden attributes.
 */
export const applyOverrides = (
  main: SystemStateEntity,
  resolved: ResolvedEntityIds,
  hass: HomeAssistant
): SystemStateEntity => {
  const count = Number(getOverrideValue("controller_count", resolved, hass))

  const overrides = {
    current_game: getOverrideValue("current_game", resolved, hass),
    selected_game: getOverrideValue("selected_game", resolved, hass),
    platform_name: getOverrideValue("platform", resolved, hass),
    controller_count: Number.isFinite(count) ? count : undefined,
  }
  const defined = Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined))

  return { ...main, attributes: { ...main.attributes, ...defined } }
}
