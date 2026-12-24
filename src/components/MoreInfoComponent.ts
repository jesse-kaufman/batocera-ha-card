/**
 * @file More info dialog: art hero, actions, and tabs for game, activity, performance and system
 *   details.
 */

// oxlint-disable max-lines

import { html, LitElement, nothing, type TemplateResult } from "lit"
import { property, state } from "lit/decorators.js"
import { CONFIRM_MS } from "../config"
import { icons } from "../icons"
import { GameState, type GameDetails } from "../models/GameState"
import {
  formatDay,
  formatDayTime,
  formatFrequency,
  formatMemory,
  formatSeconds,
  keyToLabel,
  toUpperFirst,
} from "../utils/formattingUtils"
import type { CardState } from "../models/CardState"
import type {
  BatoceraButtonAction,
  DataFreeSpaceEntity,
  HistoryKey,
  HomeAssistant,
  LoadAverageEntity,
  MemoryUsedEntity,
  NamedEntity,
  ResolvedEntityIds,
  StatsEntities,
  Tab,
} from "../types"
import type { HassEntityStateBase } from "home-assistant-js-websocket"

/** Tabs, in display order. */
const TABS: { value: Tab; label: string; icon: string }[] = [
  { value: "game", label: "Game", icon: icons.mdiGamepadVariantOutline },
  { value: "activity", label: "Activity", icon: icons.mdiTimelineClockOutline },
  { value: "performance", label: "Performance", icon: icons.mdiSpeedometer },
  { value: "system", label: "System", icon: icons.mdiDesktopTowerMonitor },
]

/**
 * Label and icon for each action button, in display order, and the question it asks once pressed,
 * while waiting for a second press to confirm; the action is also its CSS class.
 */
const BUTTONS: { action: BatoceraButtonAction; label: string; icon: string; confirm: string }[] = [
  { action: "quit", label: "Quit", icon: icons.mdiCloseCircleOutline, confirm: "Quit game?" },
  { action: "reboot", label: "Restart", icon: icons.mdiRestart, confirm: "Restart?" },
  { action: "shutdown", label: "Shutdown", icon: icons.mdiPower, confirm: "Shut down?" },
]

/** Host info keys shown elsewhere, left out of the host details list. */
const OVERVIEW_HOST_KEYS = new Set(["model", "network_ip_address", "display_resolution"])

/** Host info keys shown on the performance tab, under the meters. */
const CPU_HOST_KEYS = new Set(["cpu_model", "cpu_cores", "cpu_threads", "cpu_max_frequency"])

/**
 * Prefix of host info keys about the display (e.g. `display_resolution`), shown in their own
 * section.
 */
const DISPLAY_PREFIX = "display_"

/**
 * Whether a host info entry is about the display.
 *
 * @param entry Host info key and value.
 * @returns True for display entries.
 */
const isDisplayEntry = (entry: [string, string]): boolean => entry[0].startsWith(DISPLAY_PREFIX)

const STAR_COUNT = 5
/** Most controllers drawn for the number of players, so games for many players don't fill the row. */
const MAX_PLAYER_ICONS = 8
const MS_PER_SECOND = 1000
/** Temperature (°C) the meter is full at, and those it turns amber and red at. */
const TEMPERATURE = { max: 100, warm: 70, hot: 85 }

/**
 * Converts a temperature to °C. HA converts temperatures to the user's unit system, so a sensor
 * reported in °C may come through in °F.
 *
 * @param value Temperature.
 * @param unit Its unit of measurement.
 * @returns Temperature in °C.
 */
// oxlint-disable-next-line no-magic-numbers
const toCelsius = (value: number, unit: unknown): number =>
  // oxlint-disable-next-line no-magic-numbers
  unit === "°F" ? ((value - 32) * 5) / 9 : value

/** Label and value; those without a value aren't shown. */
type LabelledValue = [label: string, value: string | null, entityId?: string | null]

/** Labelled value that has a value; the entity, when given, opens its more info dialog. */
type KnownLabelledValue = [label: string, value: string, entityId?: string | null]

/** Status shown on the hero's chip; the tone sets the dot's color. */
interface Status {
  text: string
  tone: "on" | "standby" | "sleep" | "off"
}

/** Event on the activity timeline. */
interface ActivityEvent {
  icon: string
  label: string
  value: string
  supporting: string | null
  /** Sensor with this event's history, opened when the event is clicked; null for none. */
  entityId: string | null
}

/** Meter on the performance tab. */
interface Meter {
  label: string
  icon: string
  value: string
  /** How full the bar is (0–100), or null for no bar. */
  percent: number | null
  supporting?: string | null
  /** Bar color: "success", "warning" or "error"; the primary color when omitted. */
  tone?: "warning" | "error" | "success"
  /** Entity the meter shows; clicking the meter opens its more info dialog. */
  entityId: string
}

/**
 * More info dialog component.
 */
export class MoreInfoComponent extends LitElement {
  /** State sensor object. */
  @property({ attribute: false }) public accessor cardState!: CardState
  /** Home Assistant instance, for formatting entity states. */
  @property({ attribute: false }) public accessor hass: HomeAssistant | undefined
  /** System stats entities; null entries are not shown. */
  @property({ attribute: false }) public accessor stats: StatsEntities | undefined
  /** Button entity IDs; buttons without one are not shown. */
  @property({ attribute: false }) public accessor buttons: ResolvedEntityIds["buttons"] | undefined
  /** Sensors with history, opened from the values they back; those not found aren't linked. */
  @property({ attribute: false }) public accessor history: ResolvedEntityIds["history"] | undefined

  /** Selected tab. */
  @state() private accessor _tab: Tab = "game"
  /** Button pressed once and waiting for a second press to run, or null. */
  @state() private accessor _armed: BatoceraButtonAction | null = null

  /** Timer that disarms `_armed` when it isn't pressed again in time. */
  #disarmTimer?: ReturnType<typeof setTimeout>

  /**
   * Selects a tab, e.g. when the dialog is opened from a part of the card that has its own tab.
   *
   * @param tab Tab to show.
   */
  public selectTab(tab: Tab): void {
    this._tab = tab
  }

  /**
   * Disarms any button waiting for a second press when the dialog is removed.
   */
  public override disconnectedCallback(): void {
    super.disconnectedCallback()
    globalThis.clearTimeout(this.#disarmTimer)
    this._armed = null
  }

  /**
   * Creates render root.
   *
   * @returns Render root node.
   */
  public override createRenderRoot(): typeof this {
    return this
  }

  /**
   * Dispatches `button-press` event for given button action.
   *
   * @param action Action for pressed button.
   */
  #onButtonPress(action: BatoceraButtonAction): void {
    this.dispatchEvent(
      new CustomEvent<BatoceraButtonAction>("button-press", {
        detail: action,
        bubbles: true,
        composed: true,
      })
    )
  }

  /**
   * Gets the entity ID of a sensor with history, for linking a value to it.
   *
   * @param key Sensor's key.
   * @returns Entity ID, or null when the sensor wasn't found.
   */
  #historyId(key: HistoryKey): string | null {
    return this.history?.[key] ?? null
  }

  /**
   * Opens the more info dialog for the linked element (one with `data-entity-id`) that was clicked,
   * or activated with Enter or Space. One listener on the dialog handles every link.
   *
   * @param event Click or key event.
   */
  #onActivate(event: MouseEvent | KeyboardEvent): void {
    if (event instanceof KeyboardEvent && event.key !== "Enter" && event.key !== " ") return
    const link =
      event.target instanceof Element ? event.target.closest<HTMLElement>("[data-entity-id]") : null
    const entityId = link?.dataset.entityId
    if (!entityId) return
    event.preventDefault()
    this.dispatchEvent(
      new CustomEvent<string>("show-entity", { detail: entityId, bubbles: true, composed: true })
    )
  }

  /**
   * Handles a button press: the first press arms the button, and a second press within `CONFIRM_MS`
   * runs its action, so an accidental press does nothing.
   *
   * @param action Pressed button's action.
   */
  #onButtonClick(action: BatoceraButtonAction): void {
    if (this.#isButtonDisabled(action)) return
    globalThis.clearTimeout(this.#disarmTimer)
    if (this._armed === action) {
      this._armed = null
      this.#onButtonPress(action)
      return
    }
    this._armed = action
    this.#disarmTimer = globalThis.setTimeout(() => {
      this._armed = null
    }, CONFIRM_MS)
  }

  /**
   * Whether a button can't be used in the current state: quit only while playing, power buttons
   * only while the system is on.
   *
   * @param action Action to perform.
   * @returns True when the button is disabled.
   */
  #isButtonDisabled(action: BatoceraButtonAction): boolean {
    const { system } = this.cardState
    return action === "quit" ? system.state !== "Playing" : system.isPowerState
  }

  /**
   * Formats an entity's state with Home Assistant's formatter (units, precision, locale), falling
   * back to the raw state.
   *
   * @param entity Entity to format.
   * @returns Formatted state.
   */
  #formatState(entity: HassEntityStateBase): string {
    return this.hass?.formatEntityState?.(entity) ?? entity.state
  }

  /**
   * Gets the hero's status: what the system is doing, and a tone for its dot.
   *
   * @returns System status string.
   */
  #getStatus(): Status {
    const { system, game } = this.cardState
    if (system.state === "Off") return { text: "Off", tone: "off" }
    if (system.state === "Sleeping") return { text: "Sleeping", tone: "sleep" }
    if (system.state === "Rebooting") return { text: "Rebooting", tone: "standby" }
    if (system.state === "Playing") return { text: "Now playing", tone: "on" }
    if (system.state === "Screensaver") return { text: "Screensaver", tone: "sleep" }
    return {
      text: game.selected === GameState.NoGameSelected ? "Browsing" : "Selected game",
      tone: "on",
    }
  }

  /**
   * Renders the hero's background: the game backdrop (fan art, screenshot or title screen) when
   * there is one, otherwise the card's picture, blurred.
   *
   * @returns Background template, or nothing when there's no picture.
   */
  #renderHeroArt(): TemplateResult | typeof nothing {
    const { backdropUrl, pictureUrl } = this.cardState
    const url = backdropUrl ?? pictureUrl
    if (url == null) return nothing
    return html`
      <img class="hero-art ${backdropUrl ? "backdrop" : ""}" src=${url} alt="" aria-hidden="true" />
    `
  }

  /**
   * Renders the hero's status chip: what the system is doing, with a colored dot.
   *
   * @returns Chip template.
   */
  #renderStatusChip(): TemplateResult {
    const { text, tone } = this.#getStatus()
    const entityId = this.#historyId("state")
    return html`
      <div
        class="hero-chip tone-${tone}"
        data-entity-id=${entityId ?? nothing}
        role=${entityId ? "button" : nothing}
        tabindex=${entityId ? "0" : nothing}
      >
        <span class="status-dot"></span>
        ${text}
      </div>
    `
  }

  /**
   * Renders the hero's chip with the number of connected controllers, including 0.
   *
   * @returns Chip template.
   */
  #renderControllerChip(): TemplateResult {
    const count = this.cardState.system.controllerCount
    const entityId = this.#historyId("connected_controllers") ?? this.#historyId("controller_count")
    return html`
      <div
        class="hero-chip"
        data-entity-id=${entityId ?? nothing}
        role=${entityId ? "button" : "img"}
        tabindex=${entityId ? "0" : nothing}
        aria-label="${count} ${count === 1 ? "controller" : "controllers"} connected"
      >
        <ha-svg-icon .path=${icons.mdiController}></ha-svg-icon>
        ${count}
      </div>
    `
  }

  /**
   * Renders the hero: the picture blurred behind a status chip, the cover, how long the game has
   * been playing, and the card's title and subtitle.
   *
   * @returns Hero template.
   */
  #renderHero(): TemplateResult {
    const { title, subtitle, coverUrl, game, isShowingGame } = this.cardState
    // null unless playing; kept current by the card's 30s refresh, which builds a new CardState each time
    const { elapsedTime } = game
    return html`
      <div class="hero">
        ${this.#renderHeroArt()}
        <div class="hero-chips">${this.#renderStatusChip()} ${this.#renderControllerChip()}</div>
        <div class="hero-body">
          ${
            coverUrl
              ? html`
                  <img class="hero-cover${isShowingGame ? " game" : ""}" src=${coverUrl} alt="" />
                `
              : nothing
          }
          <div class="hero-text">
            ${
              elapsedTime
                ? html`
                    <div class="hero-elapsed">
                      ${elapsedTime === "just now" ? "Just started" : `Playing for ${elapsedTime}`}
                    </div>
                  `
                : nothing
            }
            <div class="hero-title">${title === "Unknown" ? "Batocera" : title}</div>
            ${
              subtitle
                ? html`
                    <div class="hero-subtitle">${subtitle}</div>
                  `
                : nothing
            }
          </div>
        </div>
      </div>
    `
  }

  /**
   * Renders action buttons that have an entity, or nothing when none do.
   *
   * @returns Action buttons template, or nothing.
   */
  #renderButtons(): TemplateResult | typeof nothing {
    const available = BUTTONS.filter(({ action }) => this.buttons?.[action] != null)
    if (available.length === 0) return nothing

    return html`
      <div class="actions">
        ${available.map(({ action, label, icon, confirm }) => {
          const isArmed = this._armed === action
          return html`
            <ha-control-button
              class="${action} ${isArmed ? "armed" : ""}"
              .disabled=${this.#isButtonDisabled(action)}
              label=${isArmed ? `${confirm} Press again to confirm` : label}
              @click=${(): void => this.#onButtonClick(action)}
            >
              <span class="action-content">
                ${
                  isArmed
                    ? nothing
                    : html`
                        <ha-svg-icon .path=${icon}></ha-svg-icon>
                      `
                }
                ${isArmed ? confirm : label}
              </span>
            </ha-control-button>
          `
        })}
      </div>
    `
  }

  /**
   * Renders the tab bar.
   *
   * @returns Tab bar template.
   */
  #renderTabs(): TemplateResult {
    return html`
      <div class="tabs" role="tablist" aria-label="Details">
        ${TABS.map(
          ({ value, label, icon }) => html`
            <button
              type="button"
              role="tab"
              class="tab"
              aria-selected=${value === this._tab ? "true" : "false"}
              @click=${(): void => {
                this._tab = value
              }}
            >
              <ha-svg-icon .path=${icon}></ha-svg-icon>
              <span>${label}</span>
            </button>
          `
        )}
      </div>
    `
  }

  /**
   * Renders a grid of labelled values, leaving out those without a value.
   *
   * @param facts Labels and values.
   * @returns Facts template, or nothing when no fact has a value.
   */
  // oxlint-disable-next-line class-methods-use-this
  #renderFacts(facts: LabelledValue[]): TemplateResult | typeof nothing {
    const shown = facts.filter((fact): fact is KnownLabelledValue => fact[1] != null)
    if (shown.length === 0) return nothing
    return html`
      <dl class="facts">
        ${shown.map(
          ([label, value]) => html`
            <div class="fact">
              <dt>${label}</dt>
              <dd>${value}</dd>
            </div>
          `
        )}
      </dl>
    `
  }

  /**
   * Renders labelled values, one per row, leaving out those without a value.
   *
   * @param rows Labels and values.
   * @returns List template, or nothing when no row has a value.
   */
  // oxlint-disable-next-line class-methods-use-this
  #renderInfoRows(rows: LabelledValue[]): TemplateResult | typeof nothing {
    const shown = rows.filter((row): row is KnownLabelledValue => row[1] != null)
    if (shown.length === 0) return nothing
    return html`
      <dl class="info-list">
        ${shown.map(
          ([label, value, entityId]) => html`
            <div
              class="info-row"
              data-entity-id=${entityId ?? nothing}
              role=${entityId ? "button" : nothing}
              tabindex=${entityId ? "0" : nothing}
            >
              <dt>${label}</dt>
              <dd>${value}</dd>
            </div>
          `
        )}
      </dl>
    `
  }

  /**
   * Renders content in an expansion panel, or nothing when there's no content.
   *
   * @param heading Panel heading text.
   * @param content Panel content, or nothing.
   * @param isExpanded Whether the panel starts open.
   * @returns Panel template, or nothing.
   */
  // oxlint-disable-next-line class-methods-use-this
  #renderPanel(
    heading: string,
    content: TemplateResult | typeof nothing,
    isExpanded = false
  ): TemplateResult | typeof nothing {
    if (content === nothing) return nothing
    return html`
      <ha-expansion-panel class="info-panel" outlined header=${heading} .expanded=${isExpanded}>
        ${content}
      </ha-expansion-panel>
    `
  }

  /**
   * Renders labelled values in a collapsed panel, or nothing when no row has a value.
   *
   * @param heading Panel heading text.
   * @param rows Labels and values.
   * @returns Panel template, or nothing.
   */
  #renderInfoPanel(heading: string, rows: LabelledValue[]): TemplateResult | typeof nothing {
    return this.#renderPanel(heading, this.#renderInfoRows(rows))
  }

  /**
   * Renders the message shown when a tab has nothing to show.
   *
   * @param text Message.
   * @returns Message template.
   */
  // oxlint-disable-next-line class-methods-use-this
  #renderEmpty(text: string): TemplateResult {
    return html`
      <div class="empty">${text}</div>
    `
  }

  /**
   * Gets star icons for a rating, rounded to the nearest half star.
   *
   * @param rating Rating from 0 to 1.
   * @returns Icon path for each star.
   */
  static #starIcons(rating: number): string[] {
    const halves = Math.round(rating * STAR_COUNT * 2)
    return Array.from({ length: STAR_COUNT }, (_, index) => {
      const filled = halves - index * 2
      if (filled >= 2) return icons.mdiStar
      return filled === 1 ? icons.mdiStarHalfFull : icons.mdiStarOutline
    })
  }

  /**
   * Gets the most players a game supports, for drawing one controller each.
   *
   * @param players Number of players as scraped, e.g. "2", "1-4" or "4+".
   * @returns Largest number in it, from 1 to `MAX_PLAYER_ICONS`; 1 when it has none.
   */
  static #maxPlayers(players: string): number {
    const most = Math.max(...(players.match(/\d+/gu) ?? ["1"]).map(Number))
    return Math.min(Math.max(most, 1), MAX_PLAYER_ICONS)
  }

  /**
   * Renders the game's rating as stars and a percentage, or nothing when it's unrated.
   *
   * @param rating Rating from 0 to 1, or null.
   * @returns Rating template, or nothing.
   */
  // oxlint-disable-next-line class-methods-use-this
  #renderStars(rating: number | null): TemplateResult | typeof nothing {
    if (rating == null) return nothing
    const percent = Math.round(rating * 100)
    return html`
      <span class="rating" role="img" aria-label="Rated ${percent} %">
        ${MoreInfoComponent.#starIcons(rating).map(
          (path) => html`
            <ha-svg-icon .path=${path}></ha-svg-icon>
          `
        )}
        <span class="rating-value" aria-hidden="true">${percent} %</span>
      </span>
    `
  }

  /**
   * Renders the game's rating, number of players and favorite flag on one row, or nothing when none
   * are known.
   *
   * @param details Game details.
   * @returns Row template, or nothing.
   */
  #renderRating(details: GameDetails): TemplateResult | typeof nothing {
    const { rating, players, favorite } = details
    if (rating == null && players == null && !favorite) return nothing

    return html`
      <div class="rating-row">
        ${this.#renderStars(rating)}
        ${
          players
            ? html`
                <span class="players" role="img" aria-label="${players} players">
                  <span class="player-icons">
                    ${Array.from(
                      { length: MoreInfoComponent.#maxPlayers(players) },
                      () => html`
                        <ha-svg-icon .path=${icons.mdiController}></ha-svg-icon>
                      `
                    )}
                  </span>
                  <span aria-hidden="true">${players}</span>
                </span>
              `
            : nothing
        }
        ${
          favorite
            ? html`
                <span class="favorite">
                  <ha-svg-icon .path=${icons.mdiHeart}></ha-svg-icon>
                  Favorite
                </span>
              `
            : nothing
        }
      </div>
    `
  }

  /**
   * Renders a tile with an icon, a label and its value, or nothing when there's no value.
   *
   * @param value Value, or null.
   * @param label Label above the value.
   * @param icon Icon path.
   * @returns Tile template, or nothing.
   */
  // oxlint-disable-next-line class-methods-use-this
  #renderTile(value: string | null, label: string, icon: string): TemplateResult | typeof nothing {
    if (value == null) return nothing
    return html`
      <div class="tile">
        <div class="tile-icon"><ha-svg-icon .path=${icon}></ha-svg-icon></div>
        <div class="tile-text">
          <div class="tile-label">${label}</div>
          <div class="tile-value">${value}</div>
        </div>
      </div>
    `
  }

  /**
   * Renders play count, total play time and last played tiles, or nothing when all are unknown.
   *
   * @param details Game details.
   * @returns Tiles template, or nothing.
   */
  #renderTiles(details: GameDetails): TemplateResult | typeof nothing {
    const { playCount, playTime, lastPlayed } = details
    if (playCount == null && playTime == null && lastPlayed == null) return nothing
    return html`
      <div class="tiles">
        ${this.#renderTile(playCount?.toString() ?? null, "Play count", icons.mdiCounter)}
        ${this.#renderTile(
          playTime == null ? null : formatSeconds(playTime),
          "Total play time",
          icons.mdiTimerSandComplete
        )}
        ${this.#renderTile(lastPlayed == null ? null : formatDay(lastPlayed), "Last played", icons.mdiHistory)}
      </div>
    `
  }

  /**
   * Renders the game's description, or nothing when it has none.
   *
   * @param details Game details.
   * @returns Description template, or nothing.
   */
  // oxlint-disable-next-line class-methods-use-this
  #renderDescription(details: GameDetails): TemplateResult | typeof nothing {
    if (!details.description) return nothing
    return html`
      <p class="description">${details.description}</p>
    `
  }

  /**
   * Renders the game tab: rating, play stats, description, and details of the game and its
   * platform.
   *
   * @returns Game tab template.
   */
  // oxlint-disable-next-line complexity max-lines-per-function
  #renderGame(): TemplateResult {
    const { game, platform, system } = this.cardState
    // matches the hero, which shows the screensaver's game while it runs (see CardState's title)
    const isScreensaver = system.state === "Screensaver" && game.screensaver != null
    const details = isScreensaver ? game.screensaverDetails : game.details
    const shownPlatform = isScreensaver ? platform.screensaverDetails : platform.details
    // details check narrows the type; isShowingGame already requires them
    const hasGame = this.cardState.isShowingGame && details != null

    const gameFacts: LabelledValue[] = hasGame
      ? [
          ["Genre", details.genre],
          ["Developer", details.developer],
          ["Publisher", details.publisher],
          ["Series", details.family],
          [
            "Released",
            // date only, stored at midnight UTC: format in UTC so it isn't shown as the day before
            details.releaseDate?.toLocaleDateString(undefined, {
              dateStyle: "medium",
              timeZone: "UTC",
            }) ?? null,
          ],
        ]
      : []
    const platformFacts: LabelledValue[] = [
      ["Manufacturer", shownPlatform.manufacturer],
      ["Platform released", shownPlatform.releaseYear?.toString() ?? null],
      [
        "Type",
        shownPlatform.hardwareType == null ? null : toUpperFirst(shownPlatform.hardwareType),
      ],
    ]

    const parts = [
      hasGame ? this.#renderRating(details) : nothing,
      hasGame ? this.#renderTiles(details) : nothing,
      hasGame ? this.#renderDescription(details) : nothing,
      this.#renderFacts([...gameFacts, ...platformFacts]),
    ]
    if (parts.every((part) => part === nothing)) {
      return this.#renderEmpty("No game or platform selected")
    }
    return html`
      ${parts}
    `
  }

  /**
   * Renders an event on the activity timeline.
   *
   * @param event Event to render.
   * @returns Event template.
   */
  // oxlint-disable-next-line class-methods-use-this
  #renderEvent(event: ActivityEvent): TemplateResult {
    const { icon, label, value, supporting, entityId } = event
    return html`
      <li
        class="event"
        data-entity-id=${entityId ?? nothing}
        role=${entityId ? "button" : nothing}
        tabindex=${entityId ? "0" : nothing}
      >
        <div class="event-icon"><ha-svg-icon .path=${icon}></ha-svg-icon></div>
        <div class="event-text">
          <div class="event-label">${label}</div>
          <div class="event-value">${value}</div>
          ${
            supporting
              ? html`
                  <div class="event-supporting">${supporting}</div>
                `
              : nothing
          }
        </div>
      </li>
    `
  }

  /**
   * Gets the activity timeline's events: last game start, last session, last achievement, and the
   * screensaver's game, leaving out those that haven't happened.
   *
   * @returns Events, newest kinds first.
   */
  // oxlint-disable-next-line complexity max-lines-per-function
  #getEvents(): ActivityEvent[] {
    const { system, game, platform } = this.cardState
    const isPlaying = system.state === "Playing"
    const events: ActivityEvent[] = []

    if (game.lastStart) {
      events.push({
        icon: icons.mdiPlayCircleOutline,
        label: "Last game start",
        value: formatDayTime(game.lastStart),
        supporting: isPlaying ? [game.current, game.elapsedTime].filter(Boolean).join(" · ") : null,
        entityId: this.#historyId("current_game_title"),
      })
    }
    if (!isPlaying && game.lastEnd) {
      const { lastStart, lastEnd } = game
      const length =
        lastStart != null && lastEnd >= lastStart
          ? formatSeconds((lastEnd.getTime() - lastStart.getTime()) / MS_PER_SECOND)
          : null
      events.push({
        icon: icons.mdiStopCircleOutline,
        label: "Last session",
        value: `Ended ${formatDayTime(lastEnd)}`,
        supporting: length,
        entityId: this.#historyId("state"),
      })
    }
    if (game.lastAchievement) {
      events.push({
        icon: icons.mdiTrophyOutline,
        label: "Last achievement",
        value: game.lastAchievement,
        supporting: game.lastAchievementAt ? formatDayTime(game.lastAchievementAt) : null,
        entityId: this.#historyId("last_achievement"),
      })
    }
    if (game.screensaver) {
      events.push({
        icon: icons.mdiMonitorShimmer,
        label: "Screensaver",
        value: game.screensaver,
        supporting: [
          platform.screensaverName,
          system.state === "Screensaver" ? "showing now" : null,
        ]
          .filter(Boolean)
          .join(" · "),
        entityId: this.#historyId("screensaver"),
      })
    }
    return events
  }

  /**
   * Renders the activity tab: a timeline of recent events.
   *
   * @returns Activity tab template.
   */
  #renderActivity(): TemplateResult {
    const events = this.#getEvents()
    if (events.length === 0) return this.#renderEmpty("No activity yet")
    return html`
      <ol class="timeline">
        ${events.map((event) => this.#renderEvent(event))}
      </ol>
    `
  }

  /**
   * Renders a meter: label, value and a bar, with optional supporting text.
   *
   * @param meter Meter to render.
   * @returns Meter template.
   */
  // oxlint-disable-next-line class-methods-use-this
  #renderMeter(meter: Meter): TemplateResult {
    const { label, icon, value, percent, supporting, tone, entityId } = meter
    const width =
      percent == null || !Number.isFinite(percent) ? null : Math.min(Math.max(percent, 0), 100)
    return html`
      <div
        class="meter ${tone ?? ""}"
        data-entity-id=${entityId}
        role="button"
        tabindex="0"
        aria-label="${label}: ${value}. Show details"
      >
        <ha-svg-icon class="meter-icon" .path=${icon}></ha-svg-icon>
        <div class="meter-body">
          <div class="meter-header">
            <span>${label}</span>
            <span class="meter-value">${value}</span>
          </div>
          ${
            width == null
              ? nothing
              : html`
                  <div class="meter-track">
                    <div class="meter-fill" style="width: ${width}%"></div>
                  </div>
                `
          }
          ${
            supporting
              ? html`
                  <div class="meter-supporting">${supporting}</div>
                `
              : nothing
          }
        </div>
      </div>
    `
  }

  /**
   * Gets the load average meter: 1 minute load, filled against the CPU thread count, and the 5 and
   * 15 minute loads. Amber once the load reaches the thread count.
   *
   * @param entity Load average entity.
   * @returns Load average meter data.
   */
  #loadMeter(entity: LoadAverageEntity): Meter {
    const { load_5: load5, load_15: load15 } = entity.attributes
    const threads = Number(this.cardState.system.hostInfo.cpu_threads)
    const percent = threads > 0 ? (Number(entity.state) / threads) * 100 : null
    return {
      entityId: entity.entity_id,
      label: "Load average",
      icon: icons.mdiGauge,
      value: this.#formatState(entity),
      percent,
      supporting:
        load5 == null || load15 == null
          ? null
          : `5 min ${load5.toFixed(2)} · 15 min ${load15.toFixed(2)}`,
      ...(percent != null && percent >= 100 ? { tone: "warning" as const } : {}),
    }
  }

  /**
   * Gets the memory meter: percent used, and free memory out of total.
   *
   * @param entity Memory used entity.
   * @returns Memory meter data.
   */
  #memoryMeter(entity: MemoryUsedEntity): Meter {
    const { available_mb: available, total_mb: total } = entity.attributes
    const free =
      available == null
        ? null
        : `${formatMemory(available)} free${total == null ? "" : ` of ${formatMemory(total)}`}`
    return {
      entityId: entity.entity_id,
      label: "Memory",
      icon: icons.mdiMemory,
      value: `${this.#formatState(entity)} used`,
      percent: Number(entity.state),
      supporting: free,
    }
  }

  /**
   * Gets the data partition meter: percent used, and free space out of total.
   *
   * @param entity Data partition free space entity.
   * @returns Meter data for data partition.
   */
  #dataPartitionMeter(entity: DataFreeSpaceEntity): Meter {
    const { total_gib: total, used_percent: used } = entity.attributes
    const free = this.#formatState(entity)
    return {
      entityId: entity.entity_id,
      label: "Data partition",
      icon: icons.mdiHarddisk,
      value: used == null ? `${free} free` : `${Math.round(used)} % used`,
      percent: used ?? null,
      supporting:
        used == null ? null : `${free} free${total == null ? "" : ` of ${total.toFixed(1)} GiB`}`,
    }
  }

  /**
   * Gets a temperature meter, amber when warm and red when hot.
   *
   * @param temperature Temperature entity and its name.
   * @returns Temperature meter data.
   */
  #temperatureMeter(temperature: NamedEntity): Meter {
    const { entity, name } = temperature
    const celsius = toCelsius(Number(entity.state), entity.attributes.unit_of_measurement)
    let tone: Meter["tone"] = "success"
    if (celsius >= TEMPERATURE.hot) tone = "error"
    else if (celsius >= TEMPERATURE.warm) tone = "warning"
    return {
      entityId: entity.entity_id,
      label: name,
      icon: icons.mdiThermometer,
      value: this.#formatState(entity),
      percent: (celsius / TEMPERATURE.max) * 100,
      tone,
    }
  }

  /**
   * Gets the performance tab's meters: CPU load, load average, each temperature, memory and data
   * partition, leaving out those without an entity.
   *
   * @returns Meters, in display order.
   */
  #getMeters(): Meter[] {
    const {
      cpu_load,
      load_average,
      temperatures = [],
      memory_used,
      data_free_space,
    } = this.stats ?? {}
    const meters: Meter[] = []
    if (cpu_load) {
      meters.push({
        label: "CPU load",
        icon: icons.mdiCpu64Bit,
        value: this.#formatState(cpu_load),
        percent: Number(cpu_load.state),
        entityId: cpu_load.entity_id,
      })
    }
    if (load_average) meters.push(this.#loadMeter(load_average))
    meters.push(...temperatures.map((temperature) => this.#temperatureMeter(temperature)))
    if (memory_used) meters.push(this.#memoryMeter(memory_used))
    if (data_free_space) meters.push(this.#dataPartitionMeter(data_free_space))
    return meters
  }

  /**
   * Renders CPU details from `batocera-info`: model, cores and threads, and max frequency.
   *
   * @returns CPU details template, or nothing when none are known.
   */
  #renderCpuInfo(): TemplateResult | typeof nothing {
    const { cpu_model, cpu_cores, cpu_threads, cpu_max_frequency } = this.cardState.system.hostInfo
    const rows = this.#renderInfoRows([
      ["CPU model", cpu_model ?? null],
      cpu_cores && cpu_threads
        ? ["CPU cores / threads", `${cpu_cores} / ${cpu_threads}`]
        : ["CPU cores", cpu_cores ?? null],
      ["CPU max frequency", cpu_max_frequency ? formatFrequency(cpu_max_frequency) : null],
    ])
    return rows === nothing
      ? nothing
      : html`
          <div class="cpu-info">${rows}</div>
        `
  }

  /**
   * Renders the performance tab: meters, then CPU details.
   *
   * @returns Performance tab template.
   */
  #renderPerformance(): TemplateResult {
    const meters = this.#getMeters()
    const cpuInfo = this.#renderCpuInfo()
    if (cpuInfo === nothing && meters.length === 0) {
      return this.#renderEmpty("No system stats found")
    }
    return html`
      ${
        meters.length > 0
          ? html`
              <div class="meters">${meters.map((meter) => this.#renderMeter(meter))}</div>
            `
          : nothing
      }
      ${cpuInfo}
    `
  }

  /**
   * Renders the connected controllers, by player, or nothing when none are connected.
   *
   * @returns Controllers template, or nothing.
   */
  #renderControllers(): TemplateResult | typeof nothing {
    const entries = Object.entries(this.cardState.system.controllers)
    if (entries.length === 0) return nothing
    const connectedId = this.#historyId("connected_controllers")
    return html`
      <ul class="controller-list" aria-label="Controllers">
        ${entries.map(
          ([device, name]) => html`
            <li
              data-entity-id=${connectedId ?? nothing}
              role=${connectedId ? "button" : nothing}
              tabindex=${connectedId ? "0" : nothing}
            >
              <ha-svg-icon .path=${icons.mdiController}></ha-svg-icon>
              <span class="controller-name">${name}</span>
              <span class="controller-player">
                P${Number(device.replace("/dev/input/js", "")) + 1}
              </span>
            </li>
          `
        )}
      </ul>
    `
  }

  /**
   * Renders the system tab's overview: the most useful host details.
   *
   * @returns Overview template, or nothing when there's nothing to show.
   */
  #renderOverview(): TemplateResult | typeof nothing {
    const { system } = this.cardState
    const info = system.hostInfo
    const rows = this.#renderInfoRows([
      ["Model", system.model, this.#historyId("host")],
      ["Batocera", system.version],
      ["Uptime", system.uptime],
      ["IP address", info.network_ip_address ?? null],
      ["Resolution", info.display_resolution ?? null],
    ])
    if (rows === nothing) return nothing
    return html`
      <section class="overview">${rows}</section>
    `
  }

  /**
   * Gets the diagnostics panel's rows: ROM path and the last settings and control mapping changes.
   *
   * @returns Labels and values.
   */
  #getDiagnostics(): LabelledValue[] {
    const { system, game } = this.cardState
    const { lastSettingsChange, lastControlMappingChange } = system
    return [
      ["ROM", game.details.romPath],
      [
        "Last settings change",
        lastSettingsChange ? formatDayTime(lastSettingsChange) : null,
        this.#historyId("settings_changed"),
      ],
      [
        "Last control mapping change",
        lastControlMappingChange ? formatDayTime(lastControlMappingChange) : null,
        this.#historyId("controls_changed"),
      ],
    ]
  }

  /**
   * Renders the system tab: an overview, then panels for the connected controllers (open), and the
   * rest of the host details, the display, and diagnostics (collapsed).
   *
   * @returns System tab template.
   */
  #renderSystem(): TemplateResult {
    const { system } = this.cardState
    const hostEntries = Object.entries(system.hostInfo).filter(
      ([key]) => !OVERVIEW_HOST_KEYS.has(key) && !CPU_HOST_KEYS.has(key)
    )
    const hostDetails: LabelledValue[] = hostEntries
      .filter((entry) => !isDisplayEntry(entry))
      .map(([key, value]) => [keyToLabel(key), value])
    // labelled without the prefix, as the panel heading says it: "Server", "Refresh rate"
    const displayDetails: LabelledValue[] = hostEntries
      .filter((entry) => isDisplayEntry(entry))
      .map(([key, value]) => [keyToLabel(key.slice(DISPLAY_PREFIX.length)), value])

    const overview = this.#renderOverview()
    const panels = [
      // open by default, unlike the rest: which controller is which player is often what's being checked
      this.#renderPanel("Controllers", this.#renderControllers(), true),
      this.#renderInfoPanel("Host", [
        ["Booted", system.bootTime ? formatDayTime(system.bootTime) : null],
        ...hostDetails,
      ]),
      this.#renderInfoPanel("Display", displayDetails),
      this.#renderInfoPanel("Diagnostics", this.#getDiagnostics()),
    ]
    const hasPanels = panels.some((panel) => panel !== nothing)
    if (overview === nothing && !hasPanels) return this.#renderEmpty("No system details found")
    return html`
      ${overview}
      ${
        hasPanels
          ? html`
              <div class="info-panels">${panels}</div>
            `
          : nothing
      }
    `
  }

  /**
   * Renders the selected tab's content.
   *
   * @returns Tab content template.
   */
  #renderTab(): TemplateResult {
    if (this._tab === "activity") return this.#renderActivity()
    if (this._tab === "performance") return this.#renderPerformance()
    if (this._tab === "system") return this.#renderSystem()
    return this.#renderGame()
  }

  /**
   * Renders component.
   *
   * @returns Component template.
   */
  public override render(): TemplateResult {
    return html`
      <div
        class="more-info"
        @click=${(event: MouseEvent): void => this.#onActivate(event)}
        @keydown=${(event: KeyboardEvent): void => this.#onActivate(event)}
      >
        ${this.#renderHero()} ${this.#renderButtons()} ${this.#renderTabs()}
        <div class="tab-content" role="tabpanel">${this.#renderTab()}</div>
      </div>
    `
  }
}
