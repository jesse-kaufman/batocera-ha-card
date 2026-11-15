/** @file Game system state. */

import { mdiPlay, mdiRestart, mdiSetTopBox } from "@mdi/js"
import { OFF_STATES } from "../config"
import { toUpperFirst } from "../utils/formattingUtils"
import type { Controller, SystemStateSensorAttributes, SystemStateString } from "../types"

/**
 * Holds system state information.
 */
export class SystemState {
  /** Batocera system state. */
  public state: SystemStateString
  /** Batocera system state icon. */
  public stateIcon: string
  /** Gaming system ID. */
  public id: string | null
  /** Gaming system name. */
  public name: string | null
  /** Name of gaming system of the game shown by the screensaver. */
  public screensaverName: string | null
  /** Indexes of connected controllers. */
  public controllerIndexes: string[]
  /** Mapping of connected controllers. */
  public controllers: Controller
  /** Comma-separated list of connected controllers. */
  public controllerList: string
  /** Number of controllers connected. */
  public controllerCount: number

  constructor(state: string, attributes: SystemStateSensorAttributes) {
    this.state = SystemState.#normalizeSystemState(state)
    this.stateIcon = this.#getStateIcon()
    this.id = attributes.system_id ?? null
    this.name = attributes.system_name ?? null
    this.screensaverName = attributes.screensaver_system ?? null

    this.controllers = attributes.connected_controllers ?? {}
    this.controllerCount = this.#normalizeControllerCount(attributes.controller_count)
    this.controllerList = Object.values(this.controllers).join(", ")
    this.controllerIndexes = this.#getConnectedControllers()
  }

  /**
   * @returns Indexes of connected controllers.
   */
  #getConnectedControllers(): string[] {
    return Object.keys(this.controllers).map((c) => (Number(c.replace("/dev/input/js", "")) + 1).toString())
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
