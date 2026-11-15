/** @file Batocera system state. */

import { mdiPlay, mdiRestart, mdiSetTopBox } from "@mdi/js"
import { OFF_STATES } from "../config"
import { formatUptime, toUpperFirst } from "../utils/formattingUtils"
import type { Controller, SystemStateSensorAttributes, SystemStateString } from "../types"

/**
 * Parses an optional timestamp attribute.
 *
 * @param value Timestamp string, or undefined.
 * @returns Date, or null if missing or invalid.
 */
const toDate = (value: string | undefined): Date | null => {
  const date = value == null ? null : new Date(value)
  return date == null || Number.isNaN(date.getTime()) ? null : date
}

/**
 * Holds Batocera system state information: power/activity state, connected controllers, host details, and
 * settings changes.
 */
export class SystemState {
  /** Batocera system state. */
  public state: SystemStateString
  /** Batocera system state icon. */
  public stateIcon: string
  /** Indexes of connected controllers. */
  public controllerIndexes: string[]
  /** Mapping of connected controllers. */
  public controllers: Controller
  /** Comma-separated list of connected controllers. */
  public controllerList: string
  /** Number of controllers connected. */
  public controllerCount: number
  /** Batocera version, or null if unknown. */
  public version: string | null
  /** Hardware model, or null if unknown. */
  public model: string | null
  /** When the host booted, or null if unknown. */
  public bootTime: Date | null
  /** Last settings change, or null if none. */
  public lastSettingsChange: Date | null
  /** Last control mapping change, or null if none. */
  public lastControlMappingChange: Date | null

  constructor(state: string, attributes: SystemStateSensorAttributes) {
    this.state = SystemState.#normalizeSystemState(state)
    this.stateIcon = this.#getStateIcon()

    this.controllers = attributes.connected_controllers ?? {}
    this.controllerCount = this.#normalizeControllerCount(attributes.controller_count)
    this.controllerList = Object.values(this.controllers).join(", ")
    this.controllerIndexes = this.#getConnectedControllers()

    this.version = attributes.host?.version ?? null
    this.model = attributes.host?.info?.model ?? null
    this.bootTime = toDate(attributes.host?.boot_time)
    this.lastSettingsChange = toDate(attributes.last_settings_change)
    this.lastControlMappingChange = toDate(attributes.last_control_mapping_change)
  }

  /**
   * Whether the system is off, asleep or rebooting, when no game or platform details apply and it can't
   * take actions.
   *
   * @returns True when the system is in a power state.
   */
  public get isPowerState(): boolean {
    return this.state === "Off" || this.state === "Sleeping" || this.state === "Rebooting"
  }

  /**
   * Gets uptime, or null when the system is off or the boot time is unknown.
   *
   * @returns Formatted uptime (e.g. "12d"), or null.
   */
  public get uptime(): string | null {
    return this.state === "Off" ? null : formatUptime(this.bootTime)
  }

  /**
   * Gets player numbers (1-based) of connected controllers. Without a controller mapping (e.g. when the count
   * comes from an override entity), the first `controllerCount` players are used.
   *
   * @returns Player numbers of connected controllers.
   */
  #getConnectedControllers(): string[] {
    const devices = Object.keys(this.controllers)
    if (devices.length === 0) {
      return Array.from({ length: this.controllerCount }, (_, index) => (index + 1).toString())
    }
    return devices.map((c) => (Number(c.replace("/dev/input/js", "")) + 1).toString())
  }

  /**
   * Gets Material Design icon for given system state.
   *
   * @param state System state for lookup.
   * @returns Material Design icon as a path string.
   */
  #getStateIcon(): string {
    if (this.state === "Playing") return mdiPlay
    if (this.state === "Rebooting") return mdiRestart
    return mdiSetTopBox
  }

  /**
   * Normalizes system state by replacing `null` and values in `OFF_STATES` with "Off".
   *
   * @param state System state to normalize.
   * @returns Normalized system state.
   */
  static #normalizeSystemState(state: string | null): SystemStateString {
    if (state == null) return "Off"
    return OFF_STATES.includes(state) ? "Off" : (toUpperFirst(state) as SystemStateString)
  }

  /**
   * Normalizes controller count to a valid number.
   *
   * Returns the value of `controllerCount` as a number if the result is a valid number.
   * Otherwise, returns the count of mappings in `controllers`.
   *
   * @param controllerCount Controller count from system state sensor attributes.
   * @returns Normalized controller count.
   */
  #normalizeControllerCount(controllerCount: number | undefined): number {
    const count = Number(controllerCount)
    return Number.isFinite(count) ? count : Object.keys(this.controllers).length
  }
}
