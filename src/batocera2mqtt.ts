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
import {
  formatLastSession,
  getCardPictureUrl,
  getStateIcon,
  runAction,
  validateConfig,
} from "./utils/cardUtils"
import {
  getElapsedTime,
  getImageEntityKey,
  normalizeControllerCount,
  normalizeState,
  normalizeStateValue,
  toUpperFirst,
} from "./utils/stateUtils"
import cardCss from "./assets/styles/card.css"
import commonCss from "./assets/styles/common.css"
import dialogCss from "./assets/styles/dialog.css"
import type {
  BatoceraCardConfig,
  BatoceraSensor,
  SystemState,
  SensorKey,
  HomeAssistant,
  CustomCard,
  Controller,
  ButtonKey,
} from "./types"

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

@customElement("batocera-card")
export class BatoceraCard extends LitElement {
  @state() private _config?: BatoceraCardConfig
  @state() private _moreInfoOpen?: boolean = false

  private _hass?: HomeAssistant
  private _watched: string[] = []
  private _timer?: number
  private readonly cardSize = 4

  public setConfig(config: BatoceraCardConfig): void {
    validateConfig(config)
    this._config = { name: "Batocera", ...config }
    this._watched = Object.values(this._config.entities ?? []).filter(
      (id): id is string => typeof id === "string" && id.length > 0
    )
  }

  public set hass(hass: HomeAssistant | undefined) {
    if (hass == null) throw new Error("hass object is undefined")
    const prev = this._hass
    this._hass = hass
    if (!prev || this._watched.some((id) => prev.states[id] !== hass.states[id])) {
      this.requestUpdate()
    }
  }

  public get hass(): HomeAssistant | undefined {
    return this._hass
  }

  public getCardSize(): number {
    return this.cardSize
  }

  public connectedCallback(): void {
    super.connectedCallback()
    // oxlint-disable-next-line no-magic-numbers
    this._timer = globalThis.setInterval(() => this.requestUpdate(), 30_000)
  }

  public disconnectedCallback(): void {
    super.disconnectedCallback()
    globalThis.clearInterval(this._timer)
  }

  private _stateObj(key: SensorKey): BatoceraSensor | undefined {
    const id = this._config?.entities?.[key]
    return id ? this._hass?.states[id] : undefined
  }

  private _value(key: SensorKey): string | null {
    return normalizeStateValue(this._stateObj(key))
  }

  private get _state(): SystemState {
    return normalizeState(this._value("state"))
  }

  private _art(s: SystemState): string | null {
    return getCardPictureUrl(this._stateObj(getImageEntityKey(s)))
  }

  private _controllers(): Controller {
    return this._stateObj("state")?.attributes.connected_controllers ?? {}
  }

  private _controllerCount(): number {
    const count = this._stateObj("state")?.attributes.controller_count
    return normalizeControllerCount(count, this._controllers())
  }

  private _elapsed(): string | null {
    return getElapsedTime(this._value("game_start"))
  }

  private _lastSession(): string | null {
    const attributes = this._stateObj("state")?.attributes

    return formatLastSession(
      attributes?.last_game_start,
      attributes?.last_game_end,
      this._hass?.locale?.language
    )
  }

  private _openMoreInfo(): void {
    this._moreInfoOpen = true
  }

  private _closeMoreInfo(): void {
    this._moreInfoOpen = false
  }

  // oxlint-disable-next-line complexity
  private _runAction(action: ButtonKey): void {
    runAction(this._hass, this._config?.buttons?.[action])
  }

  // oxlint-disable-next-line complexity max-lines-per-function
  protected render(): TemplateResult | typeof nothing {
    if (!this._hass || !this._config) return nothing
    const attributes = this._stateObj("state")?.attributes

    const systemState = toUpperFirst(this._state) as SystemState
    const art = this._art(systemState)
    const currentGame = attributes?.current_game
    const systemName = attributes?.system_name
    const elapsed = systemState === "Playing" ? this._elapsed() : null

    const title = systemState === "Playing" ? currentGame : (systemName ?? this._config.name ?? "Batocera")
    const subtitle = systemState === "Playing" ? (systemName ?? "Unknown system") : "In menus"

    return html`
      <ha-card>
        <button class="card ${systemState.toLowerCase()}" @click=${() => this._openMoreInfo()}>
          <div class="contents">
            ${
              art
                ? html`
                    <img class="blur" src=${art} alt="" aria-hidden="true" />
                    <img class="art" src=${art} alt="" />
                  `
                : nothing
            }

            <div class="top-row">
              <ha-badge class="${systemState.toLowerCase()}">
                <ha-svg-icon class="mode-icon" slot="icon" .path=${getStateIcon(systemState)}></ha-svg-icon>
                ${systemState}
              </ha-badge>
              <ha-badge>
                <ha-svg-icon class="controller-icon" slot="icon" .path=${mdiControllerClassic}></ha-svg-icon>
                ${this._controllerCount()}
              </ha-badge>
            </div>

            <div class="scrim">
              <div class="titles">
                <span class="sub">${subtitle}</span>
                <span class="title">${title === "Unknown" ? "No game selected" : title}</span>
              </div>
              ${
                elapsed
                  ? html`
                      <span class="elapsed">${elapsed}</span>
                    `
                  : nothing
              }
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
              <ha-list-item-base headline="Current game" supporting-text="${currentGame ?? "No game"}">
                <ha-svg-icon slot="start" .path=${mdiGamepad}></ha-svg-icon>
              </ha-list-item-base>
              <ha-list-item-base headline="Selected game" supporting-text="${systemName}">
                <ha-svg-icon slot="start" .path=${mdiConsole}></ha-svg-icon>
              </ha-list-item-base>
              <ha-list-item-base
                headline="Connected controllers"
                supporting-text="${
                  Object.values(this._controllers()).join(", ") || "No controllers connected"
                }"
              >
                <ha-svg-icon slot="start" .path=${mdiControllerClassic}></ha-svg-icon>
              </ha-list-item-base>
              <ha-list-item-base
                headline="Last game start"
                supporting-text="${
                  attributes?.last_game_start
                    ? new Date(attributes.last_game_start).toLocaleString()
                    : "unknown"
                }"
              >
                <ha-svg-icon slot="start" .path=${mdiClock}></ha-svg-icon>
              </ha-list-item-base>
              <ha-list-item-base
                headline="Last game start"
                supporting-text="${
                  attributes?.last_game_end ? new Date(attributes.last_game_end).toLocaleString() : "unknown"
                }"
              >
                <ha-svg-icon slot="start" .path=${mdiClock}></ha-svg-icon>
              </ha-list-item-base>
              ${
                systemState !== "Playing" && this._lastSession()
                  ? html`
                      <ha-list-item-base
                        headline="Last gaming session"
                        supporting-text="${this._lastSession()}"
                      >
                        <ha-svg-icon slot="start" .path=${mdiClock}></ha-svg-icon>
                      </ha-list-item-base>
                    `
                  : nothing
              }
              ${
                this._value("achievements")
                  ? html`
                      <ha-list-item-base
                        headline="Achievements"
                        supporting-text="${this._value("achievements")}"
                      >
                        <ha-svg-icon slot="start" .path=${mdiTrophyAward}></ha-svg-icon>
                      </ha-list-item-base>
                    `
                  : nothing
              }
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

  public static readonly styles = unsafeCSS(`${commonCss}\n${cardCss}\n${dialogCss}`)
}
