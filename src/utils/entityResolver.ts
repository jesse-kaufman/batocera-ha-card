/** @file Resolves the card's entities from config overrides and the main sensor's device. */

import type {
  BatoceraCardConfig,
  ButtonConfigKey,
  EntityConfigKey,
  HistoryKey,
  HomeAssistant,
  RemoteInput,
  ResolvedEntityIds,
  SystemStateEntity,
} from "../types"
import type { HassEntityState } from "home-assistant-js-websocket"

/**
 * How a Batocera2MQTT entity is recognized on the main sensor's device: its domain, plus its entity
 * ID suffix or what its state looks like. Entity IDs depend on the HA version the entity was added
 * with (HA ignores the daemon's suggested ID before 2025.10, and keeps an existing entity's ID), so
 * entities whose name doesn't give the suggested ID are matched by their state instead.
 */
interface Matcher {
  domain: string
  /** Matches the entity ID. */
  suffix?: RegExp
  /** Matches the entity's state object. */
  isMatch?(entity: HassEntityState): boolean
}

/**
 * Batocera2MQTT entities found on the main sensor's device, by config key. Basic values (current
 * game, selected game, platform, controller count) aren't listed: they come from the main sensor's
 * attributes unless overridden.
 */
const MATCHERS: Partial<Record<EntityConfigKey | ButtonConfigKey, Matcher>> = {
  current_game_cover: { domain: "image", suffix: /_current_game_cover$/u },
  current_platform_logo: { domain: "image", suffix: /_selected_platform_logo$/u },
  selected_game_cover: { domain: "image", suffix: /_selected_game_cover$/u },
  screensaver_image: { domain: "image", suffix: /_screensaver_game_cover$/u },
  game_backdrop: { domain: "image", suffix: /_game_backdrop$/u },
  screenshot: { domain: "image", suffix: /_screenshot$/u },
  cpu_load: { domain: "sensor", suffix: /_cpu_load$/u },
  load_average: { domain: "sensor", suffix: /_load_average$/u },
  memory_used: { domain: "sensor", suffix: /_memory_used$/u },
  // suggested sensor.<device>_data_free_space; named sensor.<device>_data_partition_free_space
  data_free_space: { domain: "sensor", isMatch: (entity) => "total_gib" in entity.attributes },
  // suggested sensor.<device>_temperature_cpu; named sensor.<device>_cpu_temperature
  temperature: {
    domain: "sensor",
    isMatch: (entity) => entity.attributes.device_class === "temperature",
  },
  // suggested button.<device>_quit; named button.<device>_quit_game
  quit: { domain: "button", suffix: /_quit(?:_game)?$/u },
  shutdown: { domain: "button", suffix: /_shutdown$/u },
  reboot: { domain: "button", suffix: /_reboot$/u },
}

/**
 * Sensors the dialog links to for their history, found on the main sensor's device. Each matches
 * both the ID the daemon suggests (`<domain>.<device id>_<key>`) and the one HA makes from the
 * entity's name.
 */
const HISTORY_MATCHERS: Record<Exclude<HistoryKey, "state">, Matcher> = {
  current_game_title: { domain: "sensor", suffix: /_current_game_title$/u },
  controller_count: { domain: "sensor", suffix: /_controller_count$/u },
  connected_controllers: { domain: "sensor", suffix: /_connected_controllers$/u },
  // suggested sensor.<device>_achievement; named sensor.<device>_last_achievement
  last_achievement: { domain: "sensor", suffix: /_(?:last_)?achievement$/u },
  // suggested sensor.<device>_settings_changed; named sensor.<device>_last_settings_change
  settings_changed: { domain: "sensor", suffix: /_(?:settings_changed|last_settings_change)$/u },
  // suggested sensor.<device>_controls_changed; named sensor.<device>_last_control_mapping_change
  controls_changed: {
    domain: "sensor",
    suffix: /_(?:controls_changed|last_control_mapping_change)$/u,
  },
  host: { domain: "sensor", suffix: /_host$/u },
  screensaver: { domain: "binary_sensor", suffix: /_screensaver$/u },
}

/**
 * Controller input buttons, found on the main sensor's device. Each matches both the ID the daemon
 * suggests (`button.<device id>_input_<input>`) and the one HA makes from the entity's name.
 */
const REMOTE_MATCHERS: Record<RemoteInput, Matcher> = {
  // suggested button.<device>_input_up; named button.<device>_input_d_pad_up
  up: { domain: "button", suffix: /_input_(?:d_pad_)?up$/u },
  down: { domain: "button", suffix: /_input_(?:d_pad_)?down$/u },
  left: { domain: "button", suffix: /_input_(?:d_pad_)?left$/u },
  right: { domain: "button", suffix: /_input_(?:d_pad_)?right$/u },
  a: { domain: "button", suffix: /_input_a$/u },
  b: { domain: "button", suffix: /_input_b$/u },
  x: { domain: "button", suffix: /_input_x$/u },
  y: { domain: "button", suffix: /_input_y$/u },
  start: { domain: "button", suffix: /_input_start$/u },
  select: { domain: "button", suffix: /_input_select$/u },
  // suggested button.<device>_input_pageup; named button.<device>_input_page_up_l1
  pageup: { domain: "button", suffix: /_input_page_?up(?:_l1)?$/u },
  pagedown: { domain: "button", suffix: /_input_page_?down(?:_r1)?$/u },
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
  "game_backdrop",
  "screenshot",
  "cpu_load",
  "load_average",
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

/** Entities on the main sensor's device, with their states, for finding the card's entities. */
interface DeviceEntities {
  ids: string[]
  states: HomeAssistant["states"]
}

/**
 * Whether an entity on the device matches a matcher.
 *
 * @param matcher Matcher to check.
 * @param id Entity ID.
 * @param entity Entity state.
 * @returns True when the domain, and the suffix or state check, match.
 */
const isMatchOnDevice = (
  matcher: Matcher,
  id: string,
  entity: HassEntityState | undefined
): boolean => {
  const { domain, suffix } = matcher
  if (!id.startsWith(`${domain}.`)) return false
  if (suffix != null && !suffix.test(id)) return false
  if (matcher.isMatch == null) return true
  return entity != null && matcher.isMatch(entity)
}

/**
 * Finds every entity on the main sensor's device that a matcher matches, sorted so the order is
 * stable.
 *
 * @param matcher Matcher to check.
 * @param device Entities on the main sensor's device.
 * @returns Entity IDs; empty when none match.
 */
const findAllMatching = (matcher: Matcher, device: DeviceEntities): string[] => {
  const found = device.ids.filter((id) => isMatchOnDevice(matcher, id, device.states[id]))
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts the new array filter() returned
  return found.sort()
}

/**
 * Finds every entity on the main sensor's device for a config key, sorted so the order is stable.
 *
 * @param key Config key.
 * @param device Entities on the main sensor's device.
 * @returns Entity IDs; empty when none are found or the key isn't discoverable.
 */
const findAllOnDevice = (
  key: EntityConfigKey | ButtonConfigKey,
  device: DeviceEntities
): string[] => {
  const matcher = MATCHERS[key]
  return matcher == null ? [] : findAllMatching(matcher, device)
}

/**
 * Finds the sensors the dialog links to for their history.
 *
 * @param mainEntityId Main sensor's entity ID, linked as `state`.
 * @param device Entities on the main sensor's device.
 * @returns Entity IDs by key; null for ones not found.
 */
const findHistoryEntities = (
  mainEntityId: string,
  device: DeviceEntities
): ResolvedEntityIds["history"] => ({
  state: mainEntityId,
  ...(Object.fromEntries(
    Object.entries(HISTORY_MATCHERS).map(([key, matcher]) => [
      key,
      findAllMatching(matcher, device)[0] ?? null,
    ])
  ) as Omit<ResolvedEntityIds["history"], "state">),
})

/**
 * Finds the entity on the main sensor's device for a config key. When several match (e.g.
 * temperature sensors), the alphabetically first is used, so the choice is stable.
 *
 * @param key Config key.
 * @param device Entities on the main sensor's device.
 * @returns Entity ID, or null when not found or the key isn't discoverable.
 */
const findOnDevice = (
  key: EntityConfigKey | ButtonConfigKey,
  device: DeviceEntities
): string | null => findAllOnDevice(key, device)[0] ?? null

/**
 * Resolves one entity ID: a non-blank override wins, otherwise the matching entity on the device.
 *
 * @param key Config key.
 * @param override Entity ID from the card config, if any.
 * @param device Entities on the main sensor's device.
 * @returns Entity ID, or null when not configured or found.
 */
const resolveId = (
  key: EntityConfigKey | ButtonConfigKey,
  override: string | undefined,
  device: DeviceEntities
): string | null => {
  const id = override?.trim()
  if (id) return id
  return findOnDevice(key, device)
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
 * Resolves the card's entity IDs: an override from the card config wins, otherwise the matching
 * entity on the main sensor's device is used.
 *
 * @param hass Home Assistant instance.
 * @param config Card configuration.
 * @returns Resolved entity IDs; null for ones not configured or found.
 */
export const resolveEntityIds = (
  hass: HomeAssistant,
  config: BatoceraCardConfig
): ResolvedEntityIds => {
  const device: DeviceEntities = {
    ids: getDeviceEntityIds(hass, config.entity),
    states: hass.states,
  }
  const temperatureOverride = config.entities?.temperature?.trim()

  return {
    entities: Object.fromEntries(
      ENTITY_KEYS.map((key) => [key, resolveId(key, config.entities?.[key], device)])
    ) as ResolvedEntityIds["entities"],
    buttons: Object.fromEntries(
      BUTTON_KEYS.map((key) => [key, resolveId(key, config.buttons?.[key], device)])
    ) as ResolvedEntityIds["buttons"],
    temperatures: temperatureOverride
      ? [temperatureOverride]
      : findAllOnDevice("temperature", device),
    history: findHistoryEntities(config.entity, device),
    remote: Object.fromEntries(
      Object.entries(REMOTE_MATCHERS).map(([key, matcher]) => [
        key,
        findAllMatching(matcher, device)[0] ?? null,
      ])
    ) as ResolvedEntityIds["remote"],
  }
}

/**
 * Lists every resolved entity ID, for watching state changes.
 *
 * @param resolved Entity IDs from `resolveEntityIds`.
 * @returns Every entity and button ID that was found.
 */
export const listEntityIds = (resolved: ResolvedEntityIds): string[] => [
  ...new Set(
    [
      ...Object.values(resolved.entities),
      ...Object.values(resolved.buttons),
      ...resolved.temperatures,
    ].filter((id): id is string => id != null)
  ),
]

/**
 * Applies basic overrides (current game, selected game, platform, controller count) to the main
 * sensor: each overridden value is read from its entity's state in place of the main sensor's
 * attribute. Overrides whose entity is missing or unavailable are ignored.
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
