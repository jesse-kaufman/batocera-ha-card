/** @file Game info model. */

import { formatDuration, formatElapsedTime, toDate } from "../utils/formattingUtils"
import type { SystemStateSensorAttributes, SystemStateString } from "../types"

/** Details of the selected game (also the running game while playing); null where unknown. */
export interface GameDetails {
  genre: string | null
  developer: string | null
  publisher: string | null
  /** Series the game belongs to. */
  family: string | null
  players: string | null
  /** Release date, at midnight UTC. */
  releaseDate: Date | null
  /** Rating from 0 to 1, or null when unrated. */
  rating: number | null
  favorite: boolean
  playCount: number | null
  /** Total time played, in seconds. */
  playTime: number | null
  lastPlayed: Date | null
  description: string | null
  romPath: string | null
}

/**
 * Holds game state information.
 */
export class GameState {
  /** Name of game being played or selected on the game list. */
  public selected: string
  /** Name of game being played. */
  public current: string
  /** Last game start time. */
  public lastStart: Date | null
  /** Last game end time. */
  public lastEnd: Date | null
  /** Last gaming session information. */
  public lastSession: string | null
  /** Elapsed time if currently playing. */
  public elapsedTime: string | null
  /** Last achievement time. */
  public lastAchievementAt: Date | null
  /** Last achievement data. */
  public lastAchievement: string | null
  /** Name of game shown by the screensaver. */
  public screensaver: string | null
  /** Details of the selected game (also the running game while playing). */
  public details: GameDetails
  /** Details of the game shown by the screensaver, or null when unknown. */
  public screensaverDetails: GameDetails | null

  /** No game selected text. */
  public static NoGameSelected = "No game selected"
  /** No game playing text. */
  public static NoGamePlaying = "No game playing"

  constructor(state: SystemStateString, attributes: SystemStateSensorAttributes) {
    this.selected = attributes.selected_game ?? GameState.NoGameSelected
    this.current = attributes.current_game ?? GameState.NoGamePlaying
    this.lastStart =
      attributes.last_game_start == null ? null : new Date(attributes.last_game_start)
    this.lastEnd = attributes.last_game_end == null ? null : new Date(attributes.last_game_end)
    this.lastSession = this.#formatLastSession()
    this.elapsedTime = this.#getFormattedElapsedTime(state)
    this.lastAchievement = attributes.last_achievement ?? null
    this.screensaver = attributes.screensaver_game ?? null
    this.lastAchievementAt =
      attributes.last_achievement_at == null ? null : new Date(attributes.last_achievement_at)
    this.details = GameState.#getDetails(attributes)
    this.screensaverDetails = GameState.#getScreensaverDetails(attributes)
  }

  /**
   * Gets details of the selected game from the main sensor's attributes.
   *
   * @param attributes Main sensor attributes.
   * @returns Game details object.
   */
  // oxlint-disable-next-line complexity
  static #getDetails(attributes: SystemStateSensorAttributes): GameDetails {
    return {
      genre: attributes.game_genre ?? null,
      developer: attributes.game_developer ?? null,
      publisher: attributes.game_publisher ?? null,
      family: attributes.game_family ?? null,
      players: attributes.game_players ?? null,
      releaseDate: toDate(attributes.game_release_date),
      rating: attributes.game_rating ?? null,
      favorite: attributes.game_favorite ?? false,
      playCount: attributes.game_play_count ?? null,
      playTime: attributes.game_play_time ?? null,
      lastPlayed: toDate(attributes.game_last_played),
      description: attributes.game_description ?? null,
      romPath: attributes.rom_path ?? null,
    }
  }

  /**
   * Gets details of the game shown by the screensaver from the main sensor's `screensaver_details`
   * attribute.
   *
   * @param attributes Main sensor attributes.
   * @returns Game details, or null when the attribute is missing.
   */
  // oxlint-disable-next-line complexity
  static #getScreensaverDetails(attributes: SystemStateSensorAttributes): GameDetails | null {
    const details = attributes.screensaver_details
    if (details == null) return null
    return {
      genre: details.genre ?? null,
      developer: details.developer ?? null,
      publisher: details.publisher ?? null,
      family: details.family ?? null,
      players: details.players ?? null,
      releaseDate: toDate(details.release_date),
      rating: details.rating ?? null,
      favorite: details.favorite ?? false,
      playCount: details.play_count ?? null,
      playTime: details.play_time ?? null,
      lastPlayed: toDate(details.last_played),
      description: details.description ?? null,
      romPath: null,
    }
  }

  /**
   * Gets formatted elapsed game play time for card state.
   *
   * @param state Batocera system state.
   * @returns Formatted elapsed time or null if no game playing.
   */
  #getFormattedElapsedTime(state: SystemStateString): string | null {
    return state === "Playing" && this.lastStart ? formatElapsedTime(this.lastStart) : null
  }

  /**
   * Formats last session as human-readable string.
   *
   * @param lastStart Last game start time.
   * @param lastEnd Last game end time.
   * @returns Formatted last session string.
   */
  #formatLastSession(): string | null {
    const start = this.lastStart
    const end = this.lastEnd
    if (start == null || end == null) return null

    const when = end.toLocaleString()
    if (Number.isNaN(start.getTime()) || end < start) return when

    return `${when} · ${formatDuration(end.getTime() - start.getTime())}`
  }
}
