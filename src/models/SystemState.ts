/** @file Game system state. */

import { mdiPlay, mdiRestart, mdiSetTopBox } from "@mdi/js"
import { OFF_STATES } from "../config"
import { toUpperFirst } from "../utils/formattingUtils"
import { normalizeControllerCount } from "../utils/stateUtils"
import type { SystemStateSensorAttributes, SystemStateString } from "../types"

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
  /** Gaming system icon. */
  public icon: string | null
  /** Comma-separated list of connected controllers. */
  public controllerList: string
  /** Number of controllers connected. */
  public controllerCount: number

  constructor(state: string, attributes: SystemStateSensorAttributes) {
    this.state = SystemState.#normalizeSystemState(state)
    this.stateIcon = this.#getStateIcon()
    this.id = attributes.system_id ?? null
    this.name = attributes.system_name ?? null
    this.icon = attributes.system_icon ?? null

    const controllerMap = attributes.connected_controllers ?? {}
    this.controllerCount = normalizeControllerCount(attributes.controller_count, controllerMap)
    this.controllerList = Object.values(controllerMap).join(", ")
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
}
