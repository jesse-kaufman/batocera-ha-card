/** @file Game info model. */

import { formatDuration, formatElapsedTime } from "../utils/formattingUtils"
import type { SystemStateSensorAttributes, SystemStateString } from "../types"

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

  /** No game selected text. */
  public static NoGameSelected = "No game selected"
  /** No game playing text. */
  public static NoGamePlaying = "No game playing"

  constructor(state: SystemStateString, attributes: SystemStateSensorAttributes) {
    this.selected = attributes.selected_game ?? GameState.NoGameSelected
    this.current = attributes.current_game ?? GameState.NoGamePlaying
    this.lastStart = attributes.last_game_start == null ? null : new Date(attributes.last_game_start)
    this.lastEnd = attributes.last_game_end == null ? null : new Date(attributes.last_game_end)
    this.lastSession = this.#formatLastSession()
    this.elapsedTime = this.#getFormattedElapsedTime(state)
    this.lastAchievement = attributes.last_achievement ?? null
    this.screensaver = attributes.screensaver_game ?? null
    this.lastAchievementAt =
      attributes.last_achievement_at == null ? null : new Date(attributes.last_achievement_at)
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
    if (Number.isNaN(start) || end < start) return when

    return `${when} · ${formatDuration(end.getMilliseconds() - start.getMilliseconds())}`
  }
}
