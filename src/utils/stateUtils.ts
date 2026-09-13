/** @file State-related utility functions. */

import { OFF_STATES } from "../config"
import type { BatoceraSensorEntityMap, BatoceraStateSensor, Controller, SystemState } from "../types"

/**
 * Normalizes system state value by replacing "unknown", "unavailable" and empty string with `null`.
 *
 * @param sensor Home Assistant sensor object.
 * @returns Normalized system state.
 */
export const normalizeStateValue = (sensor: BatoceraStateSensor | null): string | null =>
  sensor?.state == null ? null : ["unknown", "unavailable", ""].includes(sensor.state) ? null : sensor.state

/**
 * Normalizes system state by replacing `null` and values in `OFF_STATES` with "Off".
 *
 * @param state System state to normalize.
 * @returns Normalized system state.
 */
export const normalizeSystemState = (state: string | null): SystemState => {
  if (state == null) return "Off"
  return OFF_STATES.includes(state) ? "Off" : (state as SystemState)
}

/**
 * Normalizes controller count to a valid number.
 *
 * Returns the value of `controllerCount` as a number if the result is a valid number.
 * Otherwise, returns the count of mappings in `controllers`.
 *
 * @param controllerCount Controller count from system state sensor attributes.
 * @param controllers Controller map from system state sensor attributes.
 * @returns Normalized controller count.
 */
export const normalizeControllerCount = (
  controllerCount: number | undefined,
  controllers: Controller
): number => {
  const count = Number(controllerCount)
  return Number.isFinite(count) ? count : Object.keys(controllers).length
}

/**
 * Returns entity key for image to use for card pictures based on system state.
 *
 * @param state System state to lookup.
 * @returns Image entity key based on state.
 */
export const getImageEntityKey = (state: SystemState): keyof BatoceraSensorEntityMap => {
  if (state === "Playing") return "image"
  if (state === "Idle") return "system_logo"
  console.log("image")
  return "image"
}
