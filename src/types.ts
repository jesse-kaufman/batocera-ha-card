/** @file Type definitions. */

import type {
  HassEntityState,
  HassEntityStateAttributeBase,
  HassEntityStateBase,
} from "home-assistant-js-websocket"
import type { TemplateResult, nothing } from "lit"

export type BatoceraButtonAction = "quit" | "shutdown" | "reboot"

/** Controller input with a Batocera2MQTT button (`button.<device>_input_<input>`). */
export type RemoteInput =
  | "up"
  | "down"
  | "left"
  | "right"
  | "a"
  | "b"
  | "x"
  | "y"
  | "start"
  | "select"
  | "pageup"
  | "pagedown"

/** Entity registry entry as exposed on `hass.entities` (display subset). */
export interface EntityRegistryDisplayEntry {
  entity_id: string
  device_id?: string | null
}

export type MaybeTemplateResult = TemplateResult | typeof nothing

export interface HomeAssistant {
  states: Record<string, HassEntityState>
  entities?: Record<string, EntityRegistryDisplayEntry>
  locale?: { language: string }
  user?: { is_admin: boolean }
  themes?: { darkMode: boolean }
  callService(
    domain: string,
    service: string,
    serviceData?: Record<string, unknown>,
    target?: Record<string, unknown>
  ): Promise<unknown>
  callWS<T>(msg: Record<string, unknown>): Promise<T>
  formatEntityState?(stateObj: HassEntityStateBase, state?: string): string
}

export interface CustomCard {
  type: string
  name: string
  description?: string
  preview?: boolean
}

export type Controller = Record<string, string>

/** Static host details (`host` attribute on the main sensor). */
export interface HostAttributes {
  version?: string
  boot_time?: string
  info?: Record<string, string> & { model?: string }
}

/**
 * Details of the game shown by the screensaver (`screensaver_details` attribute); unknown fields
 * are left out.
 */
export interface ScreensaverDetailsAttribute {
  description?: string
  genre?: string
  developer?: string
  publisher?: string
  family?: string
  players?: string
  /** Date only, e.g. "1992-01-01". */
  release_date?: string
  /** Rating from 0 to 1; missing when unrated. */
  rating?: number
  favorite?: boolean
  play_count?: number
  last_played?: string
  /** Total time played, in seconds. */
  play_time?: number
  platform_manufacturer?: string
  platform_hardware_type?: string
  platform_release_year?: number
}

export interface SystemStateSensorAttributes extends HassEntityStateAttributeBase {
  connected_controllers?: Controller
  controller_count?: number
  current_game?: string
  selected_game?: string
  /** Custom collection under the cursor while browsing the "collections" group. */
  selected_custom_collection?: string
  platform_name?: string
  platform_id?: string
  /** E.g. "console", "port", "auto collection", "custom collection". */
  platform_hardware_type?: string
  platform_manufacturer?: string
  platform_release_year?: number
  /** Games in the platform's game list (hidden games left out). */
  platform_game_count?: number
  /** Platform the platform logo is for; missing while it holds the default image. */
  platform_logo_source?: string
  rom_path?: string
  rom_filename?: string
  // Details of the selected game (also the running game while playing).
  game_description?: string
  game_genre?: string
  game_developer?: string
  game_publisher?: string
  game_family?: string
  game_players?: string
  /** Date only, e.g. "1993-11-12". */
  game_release_date?: string
  /** Rating from 0 to 1; missing when unrated. */
  game_rating?: number
  game_favorite?: boolean
  game_play_count?: number
  game_last_played?: string
  /** Total time played, in seconds. */
  game_play_time?: number
  last_game_start?: string
  last_game_end?: string
  last_achievement?: string
  last_achievement_at?: string
  last_settings_change?: string
  last_control_mapping_change?: string
  screensaver: boolean
  /**
   * Media the game backdrop was taken from (e.g. "fanart", "screenshot"); missing while it holds
   * the default image.
   */
  backdrop_source?: string
  screensaver_game?: string
  screensaver_platform?: string
  /** Details of the game shown by the screensaver; kept after it stops, like `screensaver_game`. */
  screensaver_details?: ScreensaverDetailsAttribute
  host?: HostAttributes
}

export interface SystemStateEntity extends HassEntityStateBase {
  attributes: SystemStateSensorAttributes
}

/**
 * Overrides for values otherwise read from the main sensor's attributes; read from the entity's
 * state.
 */
export type BasicConfigKey = "current_game" | "selected_game" | "platform" | "controller_count"

export type ImageConfigKey =
  | "current_game_cover"
  | "current_platform_logo"
  | "selected_game_cover"
  | "screensaver_image"
  | "game_backdrop"
  | "screenshot"

export type StatsConfigKey =
  | "cpu_load"
  | "load_average"
  | "memory_used"
  | "data_free_space"
  | "temperature"

export type EntityConfigKey = BasicConfigKey | ImageConfigKey | StatsConfigKey

export type ButtonConfigKey = BatoceraButtonAction

/** Entity IDs from `entities:` in the card config; all optional. */
export type BatoceraEntityOverrides = Partial<Record<EntityConfigKey, string>>

/** Entity IDs from `buttons:` in the card config (`button.*` or `script.*`); all optional. */
export type BatoceraButtonOverrides = Partial<Record<ButtonConfigKey, string>>

/**
 * Sensors on the main sensor's device that the dialog links to for their history, beside the values
 * it shows from the main sensor's attributes. `state` is the main sensor itself.
 */
export type HistoryKey =
  | "state"
  | "current_game_title"
  | "controller_count"
  | "connected_controllers"
  | "last_achievement"
  | "settings_changed"
  | "controls_changed"
  | "host"
  | "screensaver"

/** Entity IDs resolved from overrides and the main sensor's device; null when not found. */
export interface ResolvedEntityIds {
  entities: Record<EntityConfigKey, string | null>
  buttons: Record<ButtonConfigKey, string | null>
  /**
   * Every temperature sensor: the override alone when there is one, otherwise all found on the
   * device.
   */
  temperatures: string[]
  /** Sensors the dialog links to for their history. */
  history: Record<HistoryKey, string | null>
  /** Controller input buttons. */
  remote: Record<RemoteInput, string | null>
}

export interface LoadAverageEntity extends HassEntityStateBase {
  attributes: HassEntityStateAttributeBase & { load_5?: number; load_15?: number }
}

export interface MemoryUsedEntity extends HassEntityStateBase {
  attributes: HassEntityStateAttributeBase & { available_mb?: number; total_mb?: number }
}

export interface DataFreeSpaceEntity extends HassEntityStateBase {
  attributes: HassEntityStateAttributeBase & { total_gib?: number; used_percent?: number }
}

/** Entity with its name, without the device name (e.g. "CPU temperature"). */
export interface NamedEntity {
  entity: HassEntityStateBase
  name: string
}

/** System stats entities, by config key; null when not configured or not found. */
export interface StatsEntities {
  cpu_load: HassEntityStateBase | null
  load_average: LoadAverageEntity | null
  memory_used: MemoryUsedEntity | null
  data_free_space: DataFreeSpaceEntity | null
  temperatures: NamedEntity[]
}

/** Image entities, by config key; null when not configured or not found. */
export type ImageEntities = Record<ImageConfigKey, HassEntityStateBase | null>

export type AspectRatio = "4:3" | "16:9"

/** Card look: retro TV (gradient case, thick bezels) or modern (HA's card background, thin bezels). */
export type CardTheme = "retro" | "modern"

export interface BatoceraCardConfig {
  type: string
  name?: string
  /** Main Batocera sensor. */
  entity: string
  /** Screen shape; defaults to the theme's (16:9 for modern, 4:3 for retro). */
  aspect_ratio?: AspectRatio
  /** Grid background color: an HA theme color name (e.g. "red") or a CSS color; purple when omitted. */
  grid_color?: string
  /** Card look; defaults to retro. */
  theme?: CardTheme
  entities?: BatoceraEntityOverrides
  buttons?: BatoceraButtonOverrides
}

/** More info dialog tab. */
export type Tab = "game" | "activity" | "performance" | "system"

export type SystemStateString =
  | "Playing"
  | "Idle"
  | "Rebooting"
  | "Screensaver"
  | "Sleeping"
  | "Off"

/** Entity selector field in an `ha-form` schema. */
export interface EntityField {
  name: string
  required?: boolean
  selector: { entity: { filter?: { domain: string | string[] } } }
}

/** Text field in an `ha-form` schema. */
export interface TextField {
  name: string
  selector: { text: Record<string, never> }
}

/** Collapsible section in an `ha-form` schema; its fields are stored under `name` in the config. */
export interface ExpandableSection {
  type: "expandable"
  name: string
  title: string
  icon?: string
  schema: EntityField[]
}

/** Dropdown field in an `ha-form` schema. */
export interface SelectField {
  name: string
  selector: { select: { mode: "dropdown" | "list"; options: { value: string; label: string }[] } }
}

/** HA color dropdown in an `ha-form` schema; the value is a theme color name or a CSS color. */
export interface ColorField {
  name: string
  selector: { ui_color: Record<string, never> }
}

export type SchemaItem = EntityField | TextField | SelectField | ColorField | ExpandableSection

/** Visual editor definition returned from `getConfigForm()`. */
export interface ConfigForm {
  schema: SchemaItem[]
  computeLabel(item: { name: string }): string | undefined
  computeHelper(item: { name: string }): string | undefined
  assertConfig(config: BatoceraCardConfig): void
}
