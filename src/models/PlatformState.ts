/** @file Platform state. */

import type { SystemStateSensorAttributes } from "../types"

/**
 * Holds information about the selected platform (what Batocera calls a "system": a console, arcade
 * board, computer, etc.) and the platform of the game shown by the screensaver.
 */
export class PlatformState {
  /** Selected platform ID. */
  public id: string | null
  /** Selected platform name. */
  public name: string | null
  /** Name of the platform of the game shown by the screensaver. */
  public screensaverName: string | null
  /** Custom collection under the cursor while browsing the "collections" group, or null. */
  public selectedCustomCollection: string | null
  /** Whether the selected "platform" is a collection (e.g. favorites, last played) rather than a real one. */
  public isCollection: boolean

  constructor(attributes: SystemStateSensorAttributes) {
    this.id = attributes.platform_id ?? null
    this.name = attributes.platform_name ?? null
    this.screensaverName = attributes.screensaver_platform ?? null
    this.selectedCustomCollection = attributes.selected_custom_collection ?? null
    this.isCollection = attributes.platform_hardware_type?.endsWith("collection") ?? false
  }
}
