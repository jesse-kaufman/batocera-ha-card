/** @file State-related utility functions. */

import { OFF_STATES } from "../config"
import type { BatoceraSensor, SystemState } from "../types"

export const normalizeStateValue = (sensor: BatoceraSensor | undefined) => {
  if (!sensor) return null
  return ["unknown", "unavailable", ""].includes(sensor.state) ? null : sensor.state
}

export const normalizeState = (state: string | null): SystemState => {
  if (state == null) return "Off"
  return OFF_STATES.includes(state) ? "Off" : (state as SystemState)
}

export const getImageEntityKey = (state: SystemState) => {
  if (state === "Playing") return "image"
  if (state === "Idle") return "system_logo"
  return "image"
}

export const formatDuration = (ms: number) => {
  const mins = Math.floor(ms / 60000)
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins}m`
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}
