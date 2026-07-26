import { LitElement, html, css, nothing } from "lit"
import { customElement, state } from "lit/decorators.js"
import { ICONS, type IconName } from "./icons"
import type { BatoceraAction, BatoceraCardConfig, CardMode, EntityKey, HomeAssistant } from "./types"
import type { HassEntity } from "home-assistant-js-websocket"

declare const __VERSION__: string

const OFF_STATES = ["off", "offline", "unavailable", "unknown", "standby"]
const CONFIRM_MS = 3000

@customElement("batocera-card")
export class BatoceraCard extends LitElement {
  @state() private _config?: BatoceraCardConfig
  @state() private _pending: number | null = null

  private _hass?: HomeAssistant
  private _watched: string[] = []
  private _timer?: number
  private _pendingTimer?: number

  public setConfig(config: BatoceraCardConfig): void {
    if (!config?.entities) {
      throw new Error("An `entities:` block is required")
    }
    if (!config.entities.state) {
      throw new Error("`entities.state` is required")
    }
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
    return 4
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

  private _stateObj(key: EntityKey): HassEntity | undefined {
    const id = this._config?.entities[key]
    return id ? this._hass?.states[id] : undefined
  }

  private _value(key: EntityKey): string | null {
    const s = this._stateObj(key)
    if (!s) return null
    const v = s.state
    return v === "unknown" || v === "unavailable" || v === "" ? null : v
  }

  private _picture(key: EntityKey): string | null {
    const s = this._stateObj(key)
    if (!s) return null
    const pic = s.attributes.entity_picture as string | undefined
    if (pic) return pic
    const v = s.state
    return v && (v.startsWith("http") || v.startsWith("/")) ? v : null
  }

  private get _mode(): CardMode {
    const st = (this._value("state") ?? "off").toLowerCase()
    if (OFF_STATES.includes(st)) return "off"
    return this._value("game") ? "playing" : "idle"
  }

  private _art(mode: CardMode): string | null {
    if (mode === "playing") return this._picture("image")
    if (mode === "idle") return this._picture("system_logo") ?? this._picture("image")
    return this._picture("image")
  }

  private _controllers(): string[] {
    const s = this._stateObj("controllers")
    if (!s) return []
    const toName = (c: unknown): string => {
      if (typeof c === "string") return c
      if (c && typeof c === "object") {
        const o = c as Record<string, unknown>
        return String(o.name ?? o.id ?? "Controller")
      }
      return "Controller"
    }
    const raw = s.attributes.controllers ?? s.attributes.list ?? s.attributes.devices ?? null
    if (Array.isArray(raw)) return raw.map(toName)
    if (s.state && Number.isNaN(Number(s.state))) {
      try {
        const parsed: unknown = JSON.parse(s.state)
        if (Array.isArray(parsed)) return parsed.map(toName)
      } catch {
        return s.state
          .split(",")
          .map((x: string) => x.trim())
          .filter(Boolean)
      }
    }
    return []
  }

  private _controllerCount(): number {
    const s = this._stateObj("controllers")
    const n = Number(s?.state)
    return s?.state && Number.isFinite(n) ? n : this._controllers().length
  }

  private _duration(ms: number): string {
    const mins = Math.floor(ms / 60000)
    if (mins < 1) return "just now"
    if (mins < 60) return `${mins}m`
    return `${Math.floor(mins / 60)}h ${mins % 60}m`
  }

  private _elapsed(): string | null {
    const t = Date.parse(this._value("game_start") ?? "")
    return Number.isNaN(t) ? null : this._duration(Date.now() - t)
  }

  private _lastSession(): string | null {
    const start = Date.parse(this._value("game_start") ?? "")
    const end = Date.parse(this._value("game_end") ?? "")
    if (Number.isNaN(end)) return null
    const when = new Date(end).toLocaleString(this._hass?.locale?.language, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
    if (Number.isNaN(start) || end < start) return when
    return `${when} · ${this._duration(end - start)}`
  }

  private _icon(name: IconName, size = 24) {
    return html`
      <svg viewBox="0 0 24 24" width=${size} height=${size}>
        <path d=${ICONS[name]}></path>
      </svg>
    `
  }

  private _dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector("dialog")
  }

  private _openDialog(): void {
    this._dialog()?.showModal()
  }

  private _closeDialog(): void {
    this._pending = null
    window.clearTimeout(this._pendingTimer)
    this._dialog()?.close()
  }

  private _backdropClick(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this._closeDialog()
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
    if (action.close !== false) this._closeDialog()
  }

  protected render() {
    if (!this._hass || !this._config) return nothing

    const mode = this._mode
    const art = this._art(mode)
    const game = this._value("game")
    const system = this._value("system")
    const count = this._controllerCount()
    const elapsed = mode === "playing" ? this._elapsed() : null
    const actions = this._config.actions ?? []

    const title = mode === "playing" ? game : (system ?? this._config.name ?? "Batocera")
    const subtitle = mode === "playing" ? (system ?? "") : mode === "idle" ? "In menus" : "Off"

    return html`
      <ha-card>
        <button class="face ${mode}" @click=${this._openDialog}>
          <div class="frame">
            ${art
              ? html`
                  <img class="blur" src=${art} alt="" aria-hidden="true" />
                  <img class="art" src=${art} alt="" />
                `
              : nothing}
            <span class="badge ${mode}">${mode}</span>
            ${count > 0 && mode !== "off"
              ? html`
                  <span class="pill">${this._icon("gamepad", 15)} ${count}</span>
                `
              : nothing}
            <div class="scrim">
              <div class="titles">
                <span class="title">${title}</span>
                <span class="sub">${subtitle}</span>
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

      <dialog @click=${this._backdropClick} @close=${() => (this._pending = null)}>
        <div class="sheet">
          <header>
            ${art
              ? html`
                  <img class="thumb" src=${art} alt="" />
                `
              : nothing}
            <div class="titles">
              <span class="title">${title}</span>
              <span class="sub">${subtitle}</span>
            </div>
            <button class="icon" aria-label="Close" @click=${this._closeDialog}>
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
                        class="act ${pending ? "pending" : ""} ${action.danger ? "danger" : ""}"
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
            ${count > 0
              ? html`
                  <dt>Controllers</dt>
                  <dd>${this._controllers().join(", ") || count}</dd>
                `
              : nothing}
            ${elapsed
              ? html`
                  <dt>Playing for</dt>
                  <dd>${elapsed}</dd>
                `
              : nothing}
            ${mode !== "playing" && this._lastSession()
              ? html`
                  <dt>Last played</dt>
                  <dd>${game ?? "—"} · ${this._lastSession()}</dd>
                `
              : nothing}
            ${this._value("achievements")
              ? html`
                  <dt>Achievements</dt>
                  <dd>${this._value("achievements")}</dd>
                `
              : nothing}
          </dl>

          <details>
            <summary>All attributes</summary>
            ${this._watched.map((id) => {
              const s = this._hass?.states[id]
              if (!s) return nothing
              return html`
                <p class="eid">
                  ${id}
                  <em>${s.state}</em>
                </p>
                <dl class="attrs">
                  ${Object.entries(s.attributes).map(
                    ([k, v]) => html`
                      <dt>${k}</dt>
                      <dd>${typeof v === "object" ? JSON.stringify(v) : String(v)}</dd>
                    `
                  )}
                </dl>
              `
            })}
          </details>
        </div>
      </dialog>
    `
  }

  static styles = css`
    :host {
      --b-radius: var(--ha-card-border-radius, 12px);
    }
    ha-card {
      overflow: hidden;
      padding: 0;
    }
    svg path {
      fill: currentColor;
    }

    .face {
      display: block;
      width: 100%;
      padding: 0;
      border: none;
      background: none;
      cursor: pointer;
      font: inherit;
      color: inherit;
      -webkit-tap-highlight-color: transparent;
    }
    .frame {
      position: relative;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      background: var(--secondary-background-color);
    }
    .art,
    .blur {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    .blur {
      object-fit: cover;
      filter: blur(24px) saturate(1.4);
      transform: scale(1.15);
      opacity: 0.65;
    }
    .art {
      object-fit: contain;
    }
    .face.off .art {
      filter: grayscale(1);
      opacity: 0.45;
    }
    .face.off .blur {
      filter: grayscale(1) blur(24px);
      opacity: 0.3;
    }

    .badge,
    .pill {
      position: absolute;
      top: 8px;
      font-size: 11px;
      line-height: 1;
      padding: 5px 9px;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.55);
      color: #fff;
      backdrop-filter: blur(4px);
    }
    .badge {
      left: 8px;
    }
    .badge.playing {
      background: var(--success-color, #43a047);
    }
    .pill {
      right: 8px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    .scrim {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 10px;
      padding: 28px 12px 10px;
      background: linear-gradient(transparent, rgba(0, 0, 0, 0.8));
      color: #fff;
      text-align: left;
    }
    .titles {
      min-width: 0;
    }
    .title {
      display: block;
      font-size: 16px;
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sub {
      display: block;
      font-size: 12px;
      opacity: 0.8;
    }
    .elapsed {
      font-size: 12px;
      opacity: 0.8;
      white-space: nowrap;
    }

    dialog {
      border: none;
      padding: 0;
      background: none;
      color: var(--primary-text-color);
      max-width: 420px;
      width: calc(100% - 32px);
    }
    dialog::backdrop {
      background: rgba(0, 0, 0, 0.6);
    }
    .sheet {
      background: var(--ha-card-background, var(--card-background-color));
      border-radius: var(--b-radius);
      padding: 14px;
    }
    header {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
    }
    header .titles {
      flex: 1;
    }
    header .title {
      font-size: 15px;
    }
    header .sub {
      color: var(--secondary-text-color);
      opacity: 1;
    }
    .thumb {
      width: 56px;
      height: 32px;
      object-fit: cover;
      border-radius: 4px;
      flex: none;
    }
    button.icon {
      background: none;
      border: none;
      color: var(--secondary-text-color);
      cursor: pointer;
      padding: 4px;
      display: flex;
    }

    .actions {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 14px;
    }
    .act {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 12px 6px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
      color: var(--primary-text-color);
      background: transparent;
      border: 1px solid var(--divider-color);
      border-radius: var(--b-radius);
      transition:
        background 120ms,
        color 120ms,
        border-color 120ms;
    }
    .act.danger {
      color: var(--error-color, #db4437);
      border-color: var(--error-color, #db4437);
    }
    .act.pending {
      background: var(--primary-color);
      border-color: transparent;
      color: var(--text-primary-color, #fff);
    }
    .act.danger.pending {
      background: var(--error-color, #db4437);
      color: #fff;
    }

    dl {
      margin: 0;
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 6px 16px;
      font-size: 13px;
      border-top: 1px solid var(--divider-color);
      padding-top: 12px;
    }
    dt {
      color: var(--secondary-text-color);
    }
    dd {
      margin: 0;
      text-align: right;
      word-break: break-word;
    }

    details {
      margin-top: 12px;
      font-size: 12px;
    }
    summary {
      cursor: pointer;
      color: var(--secondary-text-color);
      padding: 6px 0;
    }
    .eid {
      margin: 10px 0 4px;
      color: var(--secondary-text-color);
      font-family: var(--code-font-family, monospace);
    }
    .eid em {
      color: var(--primary-text-color);
      font-style: normal;
    }
    .attrs {
      border: none;
      padding-top: 0;
      font-size: 12px;
      gap: 2px 12px;
    }

    @media (prefers-reduced-motion: reduce) {
      .act {
        transition: none;
      }
    }
  `
}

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
