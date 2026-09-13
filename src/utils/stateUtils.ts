/** @file State-related utility functions. */

import { OFF_STATES } from "../config"
import type { SystemStateEntity, Controller, SystemStateString } from "../types"

/**
 * Normalizes system state value by replacing "unknown", "unavailable" and empty string with `null`.
 *
 * @param sensor Home Assistant sensor object.
 * @returns Normalized system state.
 */
export const normalizeStateValue = (sensor: SystemStateEntity | null): string | null =>
  sensor?.state == null ? null : ["unknown", "unavailable", ""].includes(sensor.state) ? null : sensor.state

/**
 * Normalizes a nullable date.
 *
 * @param value Value to normalize.
 * @returns Value normalized to `Date` or `null`.
 */
export const normalizeNullableDate = (value: string | undefined): Date | null =>
  value ? new Date(value) : null

/**
 * Normalizes nullable value.
 *
 * @param value Nullable value to normalize.
 * @returns Normalized value.
 */
export const normalizeNullable = <T>(value: T | null): T | null => value ?? null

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
