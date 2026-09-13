/** @file State-related utility functions. */

import { OFF_STATES } from "../config"
import { formatDuration } from "./cardUtils"
import type { BatoceraSensorEntityMap, BatoceraSensor, Controller, SystemState } from "../types"

export const normalizeStateValue = (sensor: BatoceraSensor | undefined): string | null =>
  sensor?.state == null ? null : ["unknown", "unavailable", ""].includes(sensor.state) ? null : sensor.state

export const normalizeState = (state: string | null): SystemState => {
  if (state == null) return "Off"
  return OFF_STATES.includes(state) ? "Off" : (state as SystemState)
}

export const normalizeControllerCount = (
  controllerCount: number | undefined,
  controllers: Controller
): number => {
  const count = Number(controllerCount)
  return Number.isFinite(count) ? count : Object.keys(controllers).length
}

export const getImageEntityKey = (state: SystemState): keyof BatoceraSensorEntityMap => {
  if (state === "Playing") return "image"
  if (state === "Idle") return "system_logo"
  console.log("image")
  return "image"
}

export const getElapsedTime = (gameStart: string | null): string | null => {
  const t = Date.parse(gameStart ?? "")
  return Number.isNaN(t) ? null : formatDuration(Date.now() - t)
}

export const toUpperFirst = (string: string): string => `${string.charAt(0).toUpperCase()}${string.slice(1)}`
