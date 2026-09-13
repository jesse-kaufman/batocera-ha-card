import type { HassEntity, HassEntityAttributeBase, HassEntityBase } from "home-assistant-js-websocket"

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
}

export interface CustomCard {
  type: string
  name: string
  description?: string
  preview?: boolean
}

export interface BatoceraAction {
  name: string
  icon?: string
  service: string
  data?: Record<string, unknown>
  target?: Record<string, unknown>
  confirm?: boolean
  danger?: boolean
  close?: boolean
}

export type Controller = Record<string, string>

export interface BatoceraSensorAttributes extends HassEntityAttributeBase {
  connected_controllers?: Controller
  controller_count?: number
  current_game?: string
  selected_game?: string
  system_name?: string
  system_id?: string
  last_game_start?: string
  last_game_end?: string
}

export interface BatoceraSensor extends HassEntityBase {
  attributes: BatoceraSensorAttributes
}

export interface BatoceraButton extends HassEntityBase {
  attributes: BatoceraSensorAttributes
}

export interface BatoceraButtonEntityMap {
  quit: string
  shutdown: string
  reboot: string
}

export interface BatoceraSensorEntityMap {
  state: string
  game?: string
  system?: string
  image?: string
  system_logo?: string
  controllers?: string
  achievements?: string
  game_start?: string
  game_end?: string
}

export type BatoceraEntityMap = BatoceraSensorEntityMap | BatoceraButtonEntityMap

export type SensorKey = keyof BatoceraSensorEntityMap

export type ButtonKey = keyof BatoceraButtonEntityMap

export interface BatoceraCardConfig {
  type: string
  name?: string
  entities?: BatoceraSensorEntityMap
  buttons?: BatoceraButtonEntityMap
}

export type SystemState = "Playing" | "Idle" | "Rebooting" | "Off"
