/** @file Card state model. */

import { addCacheBust, isUrl } from "../utils/urlUtils"
import { GameState } from "./GameState"
import { PlatformState } from "./PlatformState"
import { SystemState } from "./SystemState"
import type { ImageEntities, SystemStateEntity } from "../types"
import type { HassEntityStateBase } from "home-assistant-js-websocket"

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
  /**
   * URL to the game backdrop (fan art, screenshot or title screen), or null when the game has none
   * (the backdrop entity then holds the default image) or the entity isn't found.
   */
  public backdropUrl: string | null
  /** Text for card footer (e.g. "BATOCERA 41 · 12d UP"). */
  public footerText: string
  /**
   * Whether the picture comes from a game cover entity (cover art or the default image), not a
   * platform logo.
   */
  public isGameCover: boolean
  /** Whether the picture is a screenshot of the running game, which fills the whole screen. */
  public isScreenshot: boolean
  /**
   * URL to the picture as a cover: the current game's cover in place of a screenshot (or null when
   * it has none), otherwise the same as `pictureUrl`.
   */
  public coverUrl: string | null
  /**
   * Whether to show the platform's name over the screen: browsing a collection, or a platform with
   * the default logo, with no game selected.
   */
  public showCollectionTitle: boolean
  /**
   * Game count shown at the bottom of the screen on a platform or collection (e.g. "42 GAMES"), or
   * null when not browsing one.
   */
  public gameCountText: string | null
  /**
   * Whether a game is shown (the running or selected game, or the screensaver's) rather than a
   * platform or collection.
   */
  public isShowingGame: boolean

  /** Game state information. */
  public game: GameState
  /** Batocera system state information. */
  public system: SystemState
  /** Platform information. */
  public platform: PlatformState

  // oxlint-disable-next-line complexity
  constructor(
    systemStateEntity: SystemStateEntity | null,
    configName: string | undefined,
    images: ImageEntities
  ) {
    if (!systemStateEntity) throw new Error("State sensor object is undefined")

    const { state, attributes } = systemStateEntity

    this.system = new SystemState(state, attributes)
    this.platform = new PlatformState(attributes)
    this.game = new GameState(this.system.state, attributes)
    this.stateText = this.#getCardState()
    this.title = this.#getCardTitle(configName)
    this.subtitle = this.#getCardSubtitle()
    const picture = this.#getPictureEntity(images)
    this.pictureUrl = CardState.#getPictureUrl(picture)
    this.backdropUrl = attributes.backdrop_source
      ? CardState.#getPictureUrl(CardState.#firstWithImage(images.game_backdrop))
      : null
    // Includes the default image, which game cover entities hold when there's no cover or the box is off.
    this.isScreenshot = picture != null && picture === images.screenshot
    this.coverUrl = this.isScreenshot
      ? CardState.#getPictureUrl(CardState.#firstWithImage(images.current_game_cover))
      : this.pictureUrl
    this.isGameCover =
      picture != null &&
      [images.current_game_cover, images.selected_game_cover, images.screensaver_image].includes(
        picture
      )
    this.footerText = this.#getFooterText()
    // platforms showing the default logo get the collection layout, so the name says which it is
    this.showCollectionTitle =
      this.system.state === "Idle" &&
      this.game.selected === GameState.NoGameSelected &&
      (this.platform.isCollection ||
        (this.platform.isDefaultLogo &&
          picture != null &&
          picture === images.current_platform_logo))
    this.gameCountText = this.#getGameCountText()
    this.isShowingGame = this.#isShowingGame()
  }

  /**
   * Whether a game is shown rather than a platform or collection: the screensaver's game while it
   * runs (as in the title), otherwise the running or selected game, when its details are known.
   *
   * @returns True when a game is shown.
   */
  #isShowingGame(): boolean {
    const isScreensaver = this.system.state === "Screensaver" && this.game.screensaver != null
    const details = isScreensaver ? this.game.screensaverDetails : this.game.details
    return details != null && (isScreensaver || this.game.selected !== GameState.NoGameSelected)
  }

  /**
   * Gets the game count for the screen: shown while browsing a platform or collection with no game
   * selected, but not on a custom collection under the cursor, as the count is the group's.
   *
   * @returns Game count text, or null for none.
   */
  #getGameCountText(): string | null {
    const { gameCount, selectedCustomCollection } = this.platform
    if (
      gameCount == null ||
      selectedCustomCollection != null ||
      this.system.state !== "Idle" ||
      this.game.selected !== GameState.NoGameSelected
    ) {
      return null
    }
    return `${gameCount} ${gameCount === 1 ? "GAME" : "GAMES"}`
  }

  /**
   * Gets card footer text: Batocera version and uptime, leaving out parts that are unknown.
   *
   * @returns Footer text string.
   */
  #getFooterText(): string {
    const { version, uptime } = this.system
    // non-breaking spaces everywhere but after the dot, so a narrow card wraps only there
    const name = version == null ? "BATOCERA" : `BATOCERA\u00A0${version}`
    return uptime == null ? name : `${name}\u00A0· ${uptime}\u00A0UP`
  }

  /**
   * Gets card state text.
   *
   * @returns Card state text.
   */
  #getCardState(): string {
    // burned into the screen from showing it all day, so it stays when off
    if (this.system.state === "Off") return "INSERT COIN"
    if (this.system.state === "Sleeping") return "SLEEP"
    if (this.system.state === "Rebooting") return "REBOOTING"
    if (this.system.state === "Screensaver") return "INSERT COIN"
    if (this.system.state === "Playing") return "PLAYING"
    if (this.game.selected === GameState.NoGameSelected) return "SELECT PLATFORM"
    return "SELECT GAME"
  }

  /**
   * Gets primary title to display on card.
   *
   * @param configName Name from card config in YAML.
   * @returns Primary title for card.
   */
  // oxlint-disable-next-line complexity
  #getCardTitle(configName = "Batocera"): string {
    if (this.system.isPowerState) return configName
    if (this.system.state === "Playing" && this.game.current) return this.game.current
    if (this.system.state === "Screensaver" && this.game.screensaver) return this.game.screensaver
    const { selectedCustomCollection } = this.platform
    if (selectedCustomCollection && this.system.state === "Idle") return selectedCustomCollection
    if (this.#isBrowsingPlatformGames()) return this.game.selected
    return this.platform.name ?? configName
  }

  /**
   * Whether a game is selected on a real platform's game list (not a collection's).
   *
   * @returns True if browsing a platform's games.
   */
  #isBrowsingPlatformGames(): boolean {
    return (
      this.system.state === "Idle" &&
      !this.platform.isCollection &&
      this.platform.name != null &&
      this.game.selected !== GameState.NoGameSelected
    )
  }

  /**
   * Gets secondary title to display on card. Collections get none, as they aren't a platform,
   * except a custom collection under the cursor in the collections group, which is labelled as
   * one.
   *
   * @returns Secondary title for card, or an empty string for none.
   */
  // oxlint-disable-next-line complexity
  #getCardSubtitle(): string {
    if (this.system.isPowerState) return this.system.state
    if (this.system.state === "Playing") return this.platform.name ?? "Unknown platform"
    if (this.system.state === "Screensaver" && this.game.screensaver) {
      return this.platform.screensaverName ?? "Unknown platform"
    }
    if (this.system.state === "Idle" && this.platform.selectedCustomCollection) {
      return "Custom Collection"
    }
    if (this.platform.isCollection) return ""
    if (this.#isBrowsingPlatformGames()) return this.platform.name ?? ""
    return this.platform.name == null ? "Collection" : ""
  }

  /**
   * Returns the image entity to display based on system state: the latest screenshot while playing
   * (the current game cover until the first one is taken), the selected game cover (or the platform
   * logo when no game is selected or it isn't configured) while idle, the configured screensaver
   * image during the screensaver, the default image when asleep (Batocera2MQTT resets every image
   * to it on shutdown and sleep), and no image otherwise; when off, the screen shows burn-in
   * instead. An entity that has no image yet is skipped, falling back to the platform logo where
   * there is one.
   *
   * @param images Image entities from the card config.
   * @returns Image entity, or null for no image.
   */
  #getPictureEntity(images: ImageEntities): HassEntityStateBase | null {
    if (this.system.state === "Playing") {
      return CardState.#firstWithImage(
        this.#currentScreenshot(images.screenshot),
        images.current_game_cover
      )
    }
    if (this.system.state === "Screensaver") {
      return CardState.#firstWithImage(images.screensaver_image, images.current_platform_logo)
    }
    if (this.system.state === "Sleeping") {
      return CardState.#firstWithImage(images.current_game_cover, images.current_platform_logo)
    }
    if (this.system.state !== "Idle") return null

    const isGameSelected = this.game.selected !== GameState.NoGameSelected
    return CardState.#firstWithImage(
      isGameSelected ? images.selected_game_cover : null,
      images.current_platform_logo
    )
  }

  /**
   * Returns the screenshot entity if it holds a screenshot of the running game. Batocera2MQTT puts
   * the default image back when a game ends and takes the first screenshot ~30s into the next one,
   * so an image updated before the game started is the default image (or an older game's
   * screenshot).
   *
   * @param screenshot Screenshot image entity, or null if not configured or not found.
   * @returns Screenshot entity, or null when it has no screenshot of the running game.
   */
  #currentScreenshot(screenshot: HassEntityStateBase | null): HassEntityStateBase | null {
    const { lastStart } = this.game
    if (screenshot == null || lastStart == null) return null
    return new Date(screenshot.last_updated) > lastStart ? screenshot : null
  }

  /**
   * Returns the first entity that has an image. An image entity that has never received one (e.g.
   * before the first screensaver video) is `unknown`, and its picture URL would show as a broken
   * image.
   *
   * @param entities Image entities in order of preference; null for ones not configured or not
   *   found.
   * @returns First entity with an image, or null if none has one.
   */
  static #firstWithImage(...entities: (HassEntityStateBase | null)[]): HassEntityStateBase | null {
    return (
      entities.find(
        (entity) => entity != null && entity.state !== "unknown" && entity.state !== "unavailable"
      ) ?? null
    )
  }

  /**
   * Gets URL for an image entity's picture, cache-busted by its last update.
   *
   * @param entity Image entity, or null for no image.
   * @returns URL to picture, or null for no image.
   */
  static #getPictureUrl(entity: HassEntityStateBase | null): string | null {
    if (entity == null) return null
    const url = entity.attributes.entity_picture ?? (isUrl(entity.state) ? entity.state : null)
    return url == null ? null : addCacheBust(url, entity.last_updated)
  }
}
