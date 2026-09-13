/** @file Batocera2MQTT Home Assistant card. */

// oxlint-disable max-lines

import {
  mdiClock,
  mdiClose,
  mdiConsole,
  mdiControllerClassic,
  mdiGamepad,
  mdiPower,
  mdiRestart,
  mdiTrophyAward,
} from "@mdi/js"
import { LitElement, html, nothing, unsafeCSS, type TemplateResult } from "lit"
import { customElement, state } from "lit/decorators.js"
import { CARD_SIZE } from "./config"
import { CardState } from "./models/CardState"
import { runAction, validateConfig } from "./utils/cardUtils"
import cardCss from "./assets/styles/card.css"
import commonCss from "./assets/styles/common.css"
import dialogCss from "./assets/styles/dialog.css"
import type {
  BatoceraCardConfig,
  SystemStateEntity,
  SensorConfigKey,
  HomeAssistant,
  CustomCard,
  ButtonConfigKey,
} from "./types"
import type { HassEntityBase } from "home-assistant-js-websocket"

declare const __VERSION__: string

declare global {
  interface Window {
    customCards?: CustomCard[]
  }
  interface HTMLElementTagNameMap {
    "batocera-card": BatoceraCard
  }
}

// @ts-expect-error typeof globalThis has no index signature
globalThis.customCards ??= [] as CustomCard[]
// @ts-expect-error typeof globalThis has no index signature
// oxlint-disable-next-line typescript/no-unsafe-call
;(globalThis.customCards as CustomCard[]).push({
  type: "batocera-card",
  name: "Batocera",
  description: "Now playing, controllers and power actions for a Batocera box",
})

console.info(`%c BATOCERA-CARD %c ${__VERSION__}`, "background:#333;color:#fff", "")

/**
 * Batocera2MQTT card class.
 */
@customElement("batocera-card")
export class BatoceraCard extends LitElement {
  /** Home Assistant card configuration. */
  @state() private _config?: BatoceraCardConfig
  /** Controls visibility of more info dialog. */
  @state() private _moreInfoOpen?: boolean = false

  /** Home Assistant instance. */
  #hass?: HomeAssistant
  /** List entities being watched for state changes. */
  #watched: string[] = []
  /** Holds interval timer ID for connected callback. */
  #callbackTimer?: ReturnType<typeof setInterval>

  /** Home Assistant card size. */
  readonly #cardSize = CARD_SIZE
  /** Custom styles for Batocera2MQTT card. */
  public static readonly styles = unsafeCSS(`${commonCss}\n${cardCss}\n${dialogCss}`)

  /**
   * Initializes `this._config` and `this._watched`.
   *
   * @param config Card configuration from YAML.
   */
  public setConfig(config: BatoceraCardConfig): void {
    validateConfig(config)
    this._config = { name: "Batocera", ...config }
    this.#watched = Object.values(this._config.entities ?? []).filter(
      (id): id is string => typeof id === "string" && id.length > 0
    )
  }

  /**
   * Sets or updates `this._hass`.
   *
   * @param hass Home Assistant instance.
   */
  public set hass(hass: HomeAssistant | undefined) {
    if (hass == null) throw new Error("hass object is undefined")
    const prev = this.#hass
    this.#hass = hass
    if (!prev || this.#watched.some((id) => prev.states[id] !== hass.states[id])) {
      this.requestUpdate()
    }
  }

  /**
   * Getter for `this._hass`.
   *
   * @returns Home Assistant instance.
   */
  public get hass(): HomeAssistant | undefined {
    return this.#hass
  }

  /**
   * Getter for `this.cardSize`.
   *
   * @returns Card size for card.
   */
  public getCardSize(): number {
    return this.#cardSize
  }

  /**
   * Initializes connected callback and sets up callback interval timer.
   */
  public connectedCallback(): void {
    super.connectedCallback()
    // oxlint-disable-next-line no-magic-numbers
    this.#callbackTimer = globalThis.setInterval(() => this.requestUpdate(), 30_000)
  }

  /**
   * Clears connected callback and callback interval timer.
   */
  public disconnectedCallback(): void {
    super.disconnectedCallback()
    globalThis.clearInterval(this.#callbackTimer)
  }

  /**
   * Gets HomeAssistant entity object based on configuration key.
   *
   * @param key Configuration key to look up.
   * @returns Entity object or undefined if not found.
   */
  #getEntityByKey(key: SensorConfigKey): HassEntityBase | null {
    const id = this._config?.entities?.[key]
    return id == null ? null : (this.#hass?.states[id] ?? null)
  }

  /**
   * Gets system state sensor.
   *
   * @returns System state sensor object.
   */
  #getSystemStateSensor(): SystemStateEntity | null {
    return this.#getEntityByKey("state") as SystemStateEntity
  }

  /**
   * Opens more info dialog.
   */
  private _openMoreInfo(): void {
    this._moreInfoOpen = true
  }

  /**
   * Closes more info dialog.
   */
  private _closeMoreInfo(): void {
    this._moreInfoOpen = false
  }

  /**
   * Runs action for given pressed button.
   *
   * @param buttonKey Configuration key of button pressed.
   */
  private _runAction(buttonKey: ButtonConfigKey): void {
    runAction(this.#hass, this._config?.buttons?.[buttonKey])
  }

  /**
   * Renders card.
   *
   * @returns Template for card.
   */
  // oxlint-disable-next-line complexity max-lines-per-function
  protected render(): TemplateResult | typeof nothing {
    if (!this.#hass || !this._config) return nothing

    const { title, subtitle, pictureUrl, game, system } = new CardState(
      this.#getSystemStateSensor() ?? ({} as SystemStateEntity),
      this._config.name,
      this.#getEntityByKey("image"),
      this.#getEntityByKey("system_logo")
    )

    return html`
      <ha-card>
        <button class="card ${system.state.toLowerCase()}" @click=${() => this._openMoreInfo()}>
          <div class="contents">
            ${pictureUrl
              ? html`
                  <img class="blur" src=${pictureUrl} alt="" aria-hidden="true" />
                  <img class="art" src=${pictureUrl} alt="" />
                `
              : nothing}

            <div class="top-row">
              <ha-badge class="${system.state.toLowerCase()}">
                <ha-svg-icon class="mode-icon" slot="icon" .path=${system.stateIcon}></ha-svg-icon>
                ${system.state}
              </ha-badge>
              <ha-badge>
                <ha-svg-icon class="controller-icon" slot="icon" .path=${mdiControllerClassic}></ha-svg-icon>
                ${system.controllerCount}
              </ha-badge>
            </div>

            <div class="scrim">
              <div class="titles">
                <span class="sub">${subtitle}</span>
                <span class="title">${title === "Unknown" ? "No game selected" : title}</span>
              </div>
              ${game.elapsedTime
                ? html`
                    <span class="elapsed">${game.elapsedTime}</span>
                  `
                : nothing}
            </div>
          </div>
        </button>
      </ha-card>

      <ha-dialog
        @closed=${() => this._closeMoreInfo()}
        .open=${this._moreInfoOpen}
        header-title="${title}"
        header-subtitle="${subtitle}"
      >
        <div class="card-content">
          <ha-control-button-group class="actions">
            <ha-control-button class="quit" @click=${() => this._runAction("quit")}>
              <ha-svg-icon .path=${mdiClose}></ha-svg-icon>
              <div>Quit Game</div>
            </ha-control-button>
            <ha-control-button class="shutdown" @click=${() => this._runAction("shutdown")}>
              <ha-svg-icon .path=${mdiPower}></ha-svg-icon>
              <div>Shutdown</div>
            </ha-control-button>
            <ha-control-button class="reboot" @click=${() => this._runAction("reboot")}>
              <ha-svg-icon .path=${mdiRestart}></ha-svg-icon>
              <div>Restart</div>
            </ha-control-button>
          </ha-control-button-group>

          <ha-card class="details">
            <ha-list-base aria-label="Device info">
              <ha-list-item-base headline="Current game" supporting-text="${game.current}">
                <ha-svg-icon slot="start" .path=${mdiGamepad}></ha-svg-icon>
              </ha-list-item-base>
              <ha-list-item-base headline="Selected game" supporting-text="${system.name}">
                <ha-svg-icon slot="start" .path=${mdiConsole}></ha-svg-icon>
              </ha-list-item-base>
              <ha-list-item-base headline="Connected controllers" supporting-text="${system.controllerList}">
                <ha-svg-icon slot="start" .path=${mdiControllerClassic}></ha-svg-icon>
              </ha-list-item-base>
              <ha-list-item-base
                headline="Last game start"
                supporting-text="${game.lastStart?.toLocaleString() ?? "unknown"}"
              >
                <ha-svg-icon slot="start" .path=${mdiClock}></ha-svg-icon>
              </ha-list-item-base>
              <ha-list-item-base
                headline="Last game start"
                supporting-text="${game.lastEnd?.toLocaleString() ?? "unknown"}"
              >
                <ha-svg-icon slot="start" .path=${mdiClock}></ha-svg-icon>
              </ha-list-item-base>
              ${system.state !== "Playing" && game.lastSession
                ? html`
                    <ha-list-item-base headline="Last gaming session" supporting-text="${game.lastSession}">
                      <ha-svg-icon slot="start" .path=${mdiClock}></ha-svg-icon>
                    </ha-list-item-base>
                  `
                : nothing}
              ${game.lastAchievement && game.lastAchievementAt
                ? html`
                    <ha-list-item-base
                      headline="Achievements"
                      supporting-text="${game.lastAchievement} ${game.lastAchievementAt}"
                    >
                      <ha-svg-icon slot="start" .path=${mdiTrophyAward}></ha-svg-icon>
                    </ha-list-item-base>
                  `
                : nothing}
            </ha-list-base>
          </ha-card>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button data-dialog="close" appearance="plain" slot="secondaryAction">Cancel</ha-button>
          <ha-button data-dialog="close" slot="primaryAction">Submit</ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `
  }
}
