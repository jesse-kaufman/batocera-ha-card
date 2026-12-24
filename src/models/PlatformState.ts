/** @file Platform state. */

import type { SystemStateSensorAttributes } from "../types"

/** Details of a platform shown in the more info dialog; null where unknown. */
export interface PlatformDetails {
  name: string | null
  manufacturer: string | null
  releaseYear: number | null
  /** E.g. "console", "port", "auto collection". */
  hardwareType: string | null
}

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
  /** Selected platform's manufacturer, or null if unknown. */
  public manufacturer: string | null
  /** Year the selected platform was released, or null if unknown. */
  public releaseYear: number | null
  /** Selected platform's type (e.g. "console", "port", "auto collection"), or null if unknown. */
  public hardwareType: string | null
  /** Games in the selected platform's game list, or null if unknown. */
  public gameCount: number | null
  /** Whether the platform logo is the default image (the theme has no logo for the platform). */
  public isDefaultLogo: boolean
  /** Details of the platform of the game shown by the screensaver. */
  public screensaverDetails: PlatformDetails
  /**
   * Whether the selected "platform" is a collection (e.g. favorites, last played) rather than a
   * real one.
   */
  public isCollection: boolean

  // oxlint-disable-next-line complexity
  constructor(attributes: SystemStateSensorAttributes) {
    this.id = attributes.platform_id ?? null
    this.name = attributes.platform_name ?? null
    this.screensaverName = attributes.screensaver_platform ?? null
    this.selectedCustomCollection = attributes.selected_custom_collection ?? null
    this.manufacturer = attributes.platform_manufacturer ?? null
    this.releaseYear = attributes.platform_release_year ?? null
    this.hardwareType = attributes.platform_hardware_type ?? null
    this.gameCount = attributes.platform_game_count ?? null
    this.isDefaultLogo = attributes.platform_logo_source == null
    this.isCollection = attributes.platform_hardware_type?.endsWith("collection") ?? false
    this.screensaverDetails = PlatformState.#getScreensaverDetails(attributes)
  }

  /**
   * Gets details of the platform of the game shown by the screensaver.
   *
   * @param attributes Main sensor attributes.
   * @returns Screensaver platform detail data.
   */
  static #getScreensaverDetails(attributes: SystemStateSensorAttributes): PlatformDetails {
    const details = attributes.screensaver_details
    return {
      name: attributes.screensaver_platform ?? null,
      manufacturer: details?.platform_manufacturer ?? null,
      releaseYear: details?.platform_release_year ?? null,
      hardwareType: details?.platform_hardware_type ?? null,
    }
  }

  /**
   * Gets details of the selected platform.
   *
   * @returns Selected platform's name, manufacturer, release year and type.
   */
  public get details(): PlatformDetails {
    return {
      name: this.name,
      manufacturer: this.manufacturer,
      releaseYear: this.releaseYear,
      hardwareType: this.hardwareType,
    }
  }
}
