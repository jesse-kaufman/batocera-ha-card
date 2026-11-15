/** @file Type definitions. */

import type { HassEntity, HassEntityAttributeBase, HassEntityBase } from "home-assistant-js-websocket"

export type BatoceraButtonAction = "quit" | "shutdown" | "reboot"

export interface HomeAssistant {
  states: Record<string, HassEntity>
  locale?: { language: string }
  themes?: { darkMode: boolean }
  callService(
    domain: string,
    service: string,
    serviceData?: Record<string, unknown>,
    target?: Record<string, unknown>
  ): Promise<unknown>
  callWS<T>(msg: Record<string, unknown>): Promise<T>
  formatEntityState?(stateObj: HassEntityBase, state?: string): string
}

export interface CustomCard {
  type: string
  name: string
  description?: string
  preview?: boolean
}

export type Controller = Record<string, string>

export interface SystemStateSensorAttributes extends HassEntityAttributeBase {
  connected_controllers?: Controller
  controller_count?: number
  current_game?: string
  selected_game?: string
  platform_name?: string
  platform_id?: string
  last_game_start?: string
  last_game_end?: string
  last_achievement?: string
  last_achievement_at?: string
  last_settings_change?: string
  last_control_mapping_change?: string
  screensaver: boolean
  screensaver_game?: string
  screensaver_platform?: string
}

export interface SystemStateEntity extends HassEntityBase {
  attributes: SystemStateSensorAttributes
}

export interface BatoceraButton extends HassEntityBase {
  attributes: SystemStateSensorAttributes
}

export interface BatoceraButtonEntityMap {
  quit: string
  shutdown: string
  reboot: string
}

export interface BatoceraSensorEntityMap {
  state: string
  current_game_cover: string
  current_platform_logo: string
  selected_game_cover?: string
  screensaver_image?: string
  cpu_load?: string
  memory_used?: string
  data_free_space?: string
  temperature?: string
  host?: string
  settings_changed?: string
  controls_changed?: string
}

export type BatoceraEntityMap = BatoceraSensorEntityMap | BatoceraButtonEntityMap

export type SensorConfigKey = keyof BatoceraSensorEntityMap

export type ButtonConfigKey = keyof BatoceraButtonEntityMap

export type ImageConfigKey =
  | "current_game_cover"
  | "current_platform_logo"
  | "selected_game_cover"
  | "screensaver_image"

export type StatsConfigKey =
  | "cpu_load"
  | "memory_used"
  | "data_free_space"
  | "temperature"
  | "host"
  | "settings_changed"
  | "controls_changed"

export interface MemoryUsedEntity extends HassEntityBase {
  attributes: HassEntityAttributeBase & { available_mb?: number; total_mb?: number }
}

export interface DataFreeSpaceEntity extends HassEntityBase {
  attributes: HassEntityAttributeBase & { total_gib?: number; used_percent?: number }
}

/** System stats entities from the card config, by config key; null when not configured or not found. */
export type StatsEntities = Record<
  Exclude<StatsConfigKey, "memory_used" | "data_free_space">,
  HassEntityBase | null
> & {
  memory_used: MemoryUsedEntity | null
  data_free_space: DataFreeSpaceEntity | null
}

/** Image entities from the card config, by config key; null when not configured or not found. */
export type ImageEntities = Record<ImageConfigKey, HassEntityBase | null>

export interface ButtonPressEvent {
  detail: { action: BatoceraButtonAction }
  bubbles: boolean
  composed: boolean
}

export interface BatoceraCardConfig {
  type: string
  name?: string
  entities?: BatoceraSensorEntityMap
  buttons?: BatoceraButtonEntityMap
}

export type SystemStateString = "Playing" | "Idle" | "Rebooting" | "Screensaver" | "Sleeping" | "Off"
