/** @file Card state model. */

import { addCacheBust, isUrl } from "../utils/urlUtils"
import { GameState } from "./GameState"
import { SystemState } from "./SystemState"
import type { SystemStateEntity } from "../types"
import type { HassEntityBase } from "home-assistant-js-websocket"

/**
 * Batocera2MQTT card state.
 */
export class CardState {
  /** Text for card state. */
  public stateText: string
  /** Text for card title. */
  public title: string
  /** Text for card subtitle. */
  public subtitle: string
  /** URL to picture to display in card. */
  public pictureUrl: string | null

  /** Game state information. */
  public game: GameState
  /** Game system state information. */
  public system: SystemState

  constructor(
    systemStateEntity: SystemStateEntity | null,
    configName: string | undefined,
    currentGameImageEntity: HassEntityBase | null,
    systemLogoEntity: HassEntityBase | null
  ) {
    if (!systemStateEntity) throw new Error("State sensor object is undefined")
    if (!currentGameImageEntity) throw new Error("Current game image entity object is undefined")
    if (!systemLogoEntity) throw new Error("System logo entity object is undefined")

    const { state, attributes } = systemStateEntity

    this.system = new SystemState(state, attributes)
    this.game = new GameState(this.system.state, attributes)
    this.stateText = this.#getCardState()
    this.title = this.#getCardTitle(configName)
    this.subtitle = this.#getCardSubtitle()
    this.pictureUrl = this.#getCardPictureUrl(currentGameImageEntity, systemLogoEntity)
  }

  /**
   * Gets card state text.
   *
   * @returns Card state text.
   */
  #getCardState(): string {
    if (this.system.state === "Off") return "INSERT COIN"
    if (this.system.state === "Playing") return ""
    if (this.game.selected === GameState.NoGameSelected) return "SELECT SYSTEM"
    return "SELECT GAME"
  }

  /**
   * Gets primary title to display on card.
   *
   * @param configName Name from card config in YAML.
   * @returns Primary title for card.
   */
  #getCardTitle(configName: string | undefined): string {
    return this.system.state === "Playing" && this.game.current
      ? this.game.current
      : (this.system.name ?? configName ?? "Batocera")
  }

  /**
   * Gets secondary title to display on card.
   *
   * @returns Secondary title for card.
   */
  #getCardSubtitle(): string {
    if (this.system.state === "Playing") return this.system.name ?? "Unknown system"
    return this.system.name == null ? "Collection" : "Game system"
  }

  /**
   * Returns the image entity to display based on system state.
   *
   * @param currentGameImageEntity Entity for current game image.
   * @param systemLogoEntity Entity for system logo.
   * @returns Image entity.
   */
  #getPictureEntity(
    currentGameImageEntity: HassEntityBase,
    systemLogoEntity: HassEntityBase
  ): HassEntityBase {
    if (this.system.state === "Playing") return currentGameImageEntity
    if (this.system.state === "Idle") return systemLogoEntity
    return currentGameImageEntity
  }

  /**
   * Gets URL for picture to display in card.
   *
   * @param currentGameImageEntity Entity for current game image.
   * @param systemLogoEntity Entity for system logo.
   * @returns URL to picture for card.
   */
  #getCardPictureUrl(
    currentGameImageEntity: HassEntityBase,
    systemLogoEntity: HassEntityBase
  ): string | null {
    const sensor = this.#getPictureEntity(currentGameImageEntity, systemLogoEntity)
    const url = sensor.attributes.entity_picture ?? (isUrl(sensor.state) ? sensor.state : null)
    console.log("entity_picture", sensor.attributes.entity_picture)
    console.log(isUrl(sensor.state))
    console.log("url", url)
    return url == null ? null : addCacheBust(url, sensor.last_updated)
  }
}
