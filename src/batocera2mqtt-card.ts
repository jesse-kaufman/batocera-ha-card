import { mdiControllerClassic, mdiPlay, mdiRestart, mdiSetTopBox } from "@mdi/js"
import { LitElement, html, nothing, unsafeCSS } from "lit"
import { customElement, state } from "lit/decorators.js"
import { CONFIRM_MS, CARD_SIZE } from "./config"
import { ICONS, type IconName } from "./icons"
import { getCardPicture, validateConfig } from "./utils/cardUtils"
import { formatDuration, getImageEntityKey, normalizeState, normalizeStateValue } from "./utils/stateUtils"
import cardCss from "./assets/styles/card.css"
import commonCss from "./assets/styles/common.css"
import dialogCss from "./assets/styles/dialog.css"
import type {
  BatoceraAction,
  BatoceraCardConfig,
  BatoceraSensor,
  SystemState,
  EntityKey,
  HomeAssistant,
} from "./types"

declare const __VERSION__: string

declare global {
  interface Window {
    customCards?: Array<{
      type: string
      name: string
      description?: string
      preview?: boolean
    }>
  }
  interface HTMLElementTagNameMap {
    "batocera-card": BatoceraCard
  }
}

window.customCards = window.customCards ?? []
window.customCards.push({
  type: "batocera-card",
  name: "Batocera",
  description: "Now playing, controllers and power actions for a Batocera box",
})

console.info(`%c BATOCERA-CARD %c ${__VERSION__} `, "background:#333;color:#fff", "")

@customElement("batocera-card")
export class BatoceraCard extends LitElement {
  @state() private _config?: BatoceraCardConfig
  @state() private _pending: number | null = null
  @state() private _moreInfoOpen?: boolean = false

  private _hass?: HomeAssistant
  private _watched: string[] = []
  private _timer?: number
  private _pendingTimer?: number

  public setConfig(config: BatoceraCardConfig): void {
    validateConfig(config)
    this._config = { name: "Batocera", actions: [], ...config }
    this._watched = Object.values(this._config.entities).filter(
      (id): id is string => typeof id === "string" && id.length > 0
    )
  }

  public set hass(hass: HomeAssistant) {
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
    return CARD_SIZE
  }

  public connectedCallback(): void {
    super.connectedCallback()
    this._timer = window.setInterval(() => this.requestUpdate(), 30000)
  }

  public disconnectedCallback(): void {
    super.disconnectedCallback()
    window.clearInterval(this._timer)
    window.clearTimeout(this._pendingTimer)
  }

  private _stateObj(key: EntityKey): BatoceraSensor | undefined {
    const id = this._config?.entities[key]
    return id ? this._hass?.states[id] : undefined
  }

  private _value(key: EntityKey): string | null {
    return normalizeStateValue(this._stateObj(key))
  }

  private get _state(): SystemState {
    return normalizeState(this._value("state"))
  }

  private _art(state: SystemState): string | null {
    return getCardPicture(this._stateObj(getImageEntityKey(state)))
  }

  private _controllers(): string[] {
    return this._stateObj("state")?.attributes?.connected_controllers ?? []
  }

  private _controllerCount(): number {
    const count = Number(this._stateObj("state")?.attributes.controller_count)
    return count && Number.isFinite(count) ? count : this._controllers().length
  }

  private _elapsed(): string | null {
    const t = Date.parse(this._value("game_start") ?? "")
    return Number.isNaN(t) ? null : formatDuration(Date.now() - t)
  }

  private _lastSession(): string | null {
    const attributes = this._stateObj("state")?.attributes
    const start = Date.parse(attributes?.last_game_start ?? "")
    const end = Date.parse(attributes?.last_game_end ?? "")
    if (Number.isNaN(end)) return null
    const when = new Date(end).toLocaleString(this._hass?.locale?.language, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
    if (Number.isNaN(start) || end < start) return when
    return `${when} · ${formatDuration(end - start)}`
  }

  private _icon(name: IconName, size = 24) {
    return html`
      <svg viewBox="0 0 24 24" width=${size} height=${size}>
        <path d=${ICONS[name]}></path>
      </svg>
    `
  }

  private _openMoreInfo(): void {
    this._moreInfoOpen = true
  }

  private _closeMoreInfo(): void {
    this._pending = null
    window.clearTimeout(this._pendingTimer)
    this._moreInfoOpen = false
  }

  private _backdropClick(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this._closeMoreInfo()
  }

  private _runAction(index: number, action: BatoceraAction): void {
    if (action.confirm !== false && this._pending !== index) {
      this._pending = index
      window.clearTimeout(this._pendingTimer)
      this._pendingTimer = window.setTimeout(() => {
        this._pending = null
      }, CONFIRM_MS)
      return
    }
    window.clearTimeout(this._pendingTimer)
    this._pending = null
    const [domain, service] = action.service.split(".")
    if (!domain || !service) return
    void this._hass?.callService(domain, service, action.data ?? {}, action.target)
    if (action.close !== false) this._closeMoreInfo()
  }

  protected render() {
    if (!this._hass || !this._config) return nothing
    const attributes = this._stateObj("state")?.attributes

    const state = `${this._state.charAt(0).toUpperCase()}${this._state.slice(1)}` as SystemState
    const art = this._art(state)
    const currentGame = attributes?.current_game
    const selectedGame = attributes?.selected_game
    const systemName = attributes?.system_name
    const elapsed = state === "Playing" ? this._elapsed() : null
    const actions = this._config.actions ?? []

    const title = state === "Playing" ? currentGame : (systemName ?? this._config.name ?? "Batocera")
    const subtitle = state === "Playing" ? (systemName ?? "Unknown system") : "In menus"

    const getStateIcon = (state: SystemState) => {
      if (state === "Playing") return mdiPlay
      if (state === "Rebooting") return mdiRestart
      return mdiSetTopBox
    }

    return html`
      <ha-card>
        <button class="card ${state.toLowerCase()}" @click=${this._openMoreInfo}>
          <div class="contents">
            ${art
              ? html`
                  <img class="blur" src=${art} alt="" aria-hidden="true" />
                  <img class="art" src=${art} alt="" />
                `
              : nothing}

            <div class="top-row">
              <ha-badge class="${state.toLowerCase()}">
                <ha-svg-icon class="mode-icon" slot="icon" .path=${getStateIcon(state)}></ha-svg-icon>
                ${state}
              </ha-badge>
              <ha-badge>
                <ha-svg-icon class="controller-icon" slot="icon" .path=${mdiControllerClassic}></ha-svg-icon>
                ${this._controllerCount() ?? 0}
              </ha-badge>
            </div>

            <div class="scrim">
              <div class="titles">
                <span class="sub">${subtitle}</span>
                <span class="title">${title === "Unknown" ? "No game selected" : title}</span>
              </div>
              ${elapsed
                ? html`
                    <span class="elapsed">${elapsed}</span>
                  `
                : nothing}
            </div>
          </div>
        </button>
      </ha-card>

      <ha-dialog
        @closed=${this._closeMoreInfo}
        .open=${this._moreInfoOpen}
        header-title="${title}"
        header-subtitle="${subtitle}"
      >
        <div>"${this._moreInfoOpen}"</div>
        <ha-dialog-footer slot="footer">
          <ha-button data-dialog="close" appearance="plain" slot="secondaryAction">Cancel</ha-button>
          <ha-button data-dialog="close" slot="primaryAction">Submit</ha-button>
        </ha-dialog-footer>
      </ha-dialog>

      <dialog @click=${this._backdropClick} @close=${() => (this._pending = null)}>
        <div class="contents">
          <header>
            ${art
              ? html`
                  <img class="thumb" src=${art} alt="" />
                `
              : nothing}
            <div class="titles">
              <span class="sub">${subtitle}</span>
              <span class="title">${title}</span>
            </div>
            <button class="icon" aria-label="Close" @click=${this._closeMoreInfo}>
              ${this._icon("close", 20)}
            </button>
          </header>

          ${actions.length
            ? html`
                <div class="actions">
                  ${actions.map((action, i) => {
                    const pending = this._pending === i
                    return html`
                      <button
                        class="${pending ? "pending" : ""} ${action.danger ? "danger" : ""}"
                        @click=${() => this._runAction(i, action)}
                      >
                        ${this._icon(action.icon ?? "close", 22)}
                        <span>${pending ? "Confirm?" : action.name}</span>
                      </button>
                    `
                  })}
                </div>
              `
            : nothing}

          <dl>
            ${currentGame
              ? html`
                  <dt>Current game</dt>
                  <dd>${currentGame}</dd>
                `
              : nothing}
            ${html`
              <dt>Selected game</dt>
              <dd>${selectedGame}</dd>
              <dt>Selected system</dt>
              <dd>${systemName}</dd>
              <dt>Controller count</dt>
              <dd>${this._controllerCount()}</dd>
              <dt>Controllers</dt>
              <dd>${this._controllers()}</dd>
            `}
            ${elapsed
              ? html`
                  <dt>Playing for</dt>
                  <dd>${elapsed}</dd>
                `
              : nothing}
            ${html`
              <dt>Last game start</dt>
              <dd>${new Date(attributes?.last_game_start ?? "").toLocaleString()}</dd>
              <dt>Last game end</dt>
              <dd>${new Date(attributes?.last_game_end ?? "").toLocaleString()}</dd>
            `}
            ${state !== "Playing" && this._lastSession()
              ? html`
                  <dt>Last played</dt>
                  <dd>${currentGame ?? "—"} · ${this._lastSession()}</dd>
                `
              : nothing}
            ${this._value("achievements")
              ? html`
                  <dt>Achievements</dt>
                  <dd>${this._value("achievements")}</dd>
                `
              : nothing}
          </dl>
        </div>
      </dialog>
    `
  }

  static styles = unsafeCSS(`${commonCss}\n${cardCss}\n${dialogCss}`)
}
