/** @file Looks up the state of the card's resolved entities. */

import { toUpperFirst } from "./formattingUtils"
import type {
  EntityConfigKey,
  HomeAssistant,
  ImageEntities,
  NamedEntity,
  ResolvedEntityIds,
  StatsEntities,
} from "../types"
import type { HassEntityStateBase } from "home-assistant-js-websocket"

/**
 * Gets entities with their names, leaving out the device name HA puts in front (e.g. "Batocera
 * CPU temperature" becomes "CPU temperature"). The main sensor has no name of its own, so its
 * friendly name is the device name.
 *
 * @param hass Home Assistant instance.
 * @param mainEntityId Main sensor's entity ID.
 * @param ids Entity IDs.
 * @returns Entities that exist, with their names.
 */
const getNamedEntities = (
  hass: HomeAssistant,
  mainEntityId: string,
  ids: string[]
): NamedEntity[] => {
  const deviceName = hass.states[mainEntityId]?.attributes.friendly_name
  return ids.flatMap((id) => {
    const entity = hass.states[id]
    if (entity == null) return []
    const name = entity.attributes.friendly_name ?? id
    const shortName =
      deviceName && name.startsWith(`${deviceName} `) ? name.slice(deviceName.length + 1) : name
    return [{ entity, name: toUpperFirst(shortName) }]
  })
}

/**
 * Gets HomeAssistant entity object based on configuration key.
 *
 * @param hass Home Assistant instance.
 * @param resolved Resolved entity IDs.
 * @param key Configuration key to look up.
 * @returns Entity object or null if not configured or found.
 */
export const getEntityByKey = (
  hass: HomeAssistant,
  resolved: ResolvedEntityIds,
  key: EntityConfigKey
): HassEntityStateBase | null => {
  const id = resolved.entities[key]
  return id == null ? null : (hass.states[id] ?? null)
}

/**
 * Gets image entities for the card picture.
 *
 * @param hass Home Assistant instance.
 * @param resolved Resolved entity IDs.
 * @returns Image entities by config key.
 */
export const getImageEntities = (
  hass: HomeAssistant,
  resolved: ResolvedEntityIds
): ImageEntities => ({
  current_game_cover: getEntityByKey(hass, resolved, "current_game_cover"),
  current_platform_logo: getEntityByKey(hass, resolved, "current_platform_logo"),
  selected_game_cover: getEntityByKey(hass, resolved, "selected_game_cover"),
  screensaver_image: getEntityByKey(hass, resolved, "screensaver_image"),
  game_backdrop: getEntityByKey(hass, resolved, "game_backdrop"),
  screenshot: getEntityByKey(hass, resolved, "screenshot"),
})

/**
 * Gets system stats entities for the more info dialog.
 *
 * @param hass Home Assistant instance.
 * @param resolved Resolved entity IDs.
 * @param mainEntityId Main sensor's entity ID.
 * @returns System stats entities by config key.
 */
export const getStatsEntities = (
  hass: HomeAssistant,
  resolved: ResolvedEntityIds,
  mainEntityId: string
): StatsEntities => ({
  cpu_load: getEntityByKey(hass, resolved, "cpu_load"),
  load_average: getEntityByKey(hass, resolved, "load_average"),
  memory_used: getEntityByKey(hass, resolved, "memory_used"),
  data_free_space: getEntityByKey(hass, resolved, "data_free_space"),
  temperatures: getNamedEntities(hass, mainEntityId, resolved.temperatures),
})

/**
 * Gets the main sensor's device page, for admins only, as the device pages are in settings.
 *
 * @param hass Home Assistant instance.
 * @param mainEntityId Main sensor's entity ID.
 * @returns Device page path, or null when there's no device or the user isn't an admin.
 */
export const getDevicePath = (hass: HomeAssistant, mainEntityId: string): string | null => {
  if (!hass.user?.is_admin) return null
  const deviceId = hass.entities?.[mainEntityId]?.device_id
  return deviceId == null ? null : `/config/devices/device/${deviceId}`
}
