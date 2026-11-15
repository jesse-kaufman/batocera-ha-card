/** @file Batocera2MQTT Home Assistant card. */

// oxlint-disable max-lines

import { LitElement, html, nothing, unsafeCSS, type TemplateResult } from "lit"
import { customElement, state } from "lit/decorators.js"
import { MoreInfoComponent } from "./components/MoreInfoComponent"
import { CARD_SIZE } from "./config"
import { CardState } from "./models/CardState"
import { runAction, validateConfig } from "./utils/cardUtils"
import cardCss from "./assets/styles/card.css"
import dialogCss from "./assets/styles/dialog.css"
import type {
  BatoceraCardConfig,
  SystemStateEntity,
  SensorConfigKey,
  HomeAssistant,
  CustomCard,
  ButtonConfigKey,
  BatoceraButtonAction,
  StatsEntities,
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

customElements.define("b2m-more-info", MoreInfoComponent)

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
  public static override readonly styles = unsafeCSS(`${cardCss}\n${dialogCss}`)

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
  public override connectedCallback(): void {
    super.connectedCallback()
    // oxlint-disable-next-line no-magic-numbers
    this.#callbackTimer = globalThis.setInterval(() => this.requestUpdate(), 30_000)
  }

  /**
   * Clears connected callback and callback interval timer.
   */
  public override disconnectedCallback(): void {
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
   * Gets system stats entities for the more info dialog.
   *
   * @returns System stats entities by config key.
   */
  #getStatsEntities(): StatsEntities {
    return {
      cpu_load: this.#getEntityByKey("cpu_load"),
      memory_used: this.#getEntityByKey("memory_used"),
      data_free_space: this.#getEntityByKey("data_free_space"),
      temperature: this.#getEntityByKey("temperature"),
      host: this.#getEntityByKey("host"),
      settings_changed: this.#getEntityByKey("settings_changed"),
      controls_changed: this.#getEntityByKey("controls_changed"),
    }
  }

  /**
   * Opens more info dialog.
   */
  #openMoreInfo(): void {
    this._moreInfoOpen = true
  }

  /**
   * Closes more info dialog.
   */
  #closeMoreInfo(): void {
    this._moreInfoOpen = false
  }

  /**
   * Runs action for given pressed button.
   *
   * @param buttonKey Configuration key of button pressed.
   */
  #runAction(buttonKey: ButtonConfigKey): void {
    runAction(this.#hass, this._config?.buttons?.[buttonKey])
  }

  /**
   * Renders card.
   *
   * @returns Template for card.
   */
  // oxlint-disable-next-line complexity max-lines-per-function
  protected override render(): TemplateResult | typeof nothing {
    if (!this.#hass || !this._config) return nothing

    const cardState = new CardState(
      this.#getSystemStateSensor() ?? ({} as SystemStateEntity),
      this._config.name,
      {
        current_game_cover: this.#getEntityByKey("current_game_cover"),
        current_platform_logo: this.#getEntityByKey("current_platform_logo"),
        selected_game_cover: this.#getEntityByKey("selected_game_cover"),
        screensaver_image: this.#getEntityByKey("screensaver_image"),
      }
    )
    const { stateText, title, subtitle, pictureUrl, system, platform } = cardState

    return html`
      <ha-card class="card">
        <div
          class="${system.state.toLowerCase()} ${platform.id?.toLowerCase()}"
          @click=${() => this.#openMoreInfo()}
        >
          <div class="bezel">
            <div class="screen">
              <div class="state">${stateText}</div>
              ${
                pictureUrl
                  ? html`
                      <img class="blur" src=${pictureUrl} alt="" aria-hidden="true" />
                      <div class="art" style="background-image: url('${pictureUrl}')" alt="" />
                    `
                  : nothing
              }
              <div class="grill"></div>
            </div>
          </div>

          <div class="primary-info">
            <div class="game-info">
              <div class="title">${title === "Unknown" ? "Batocera" : title}</div>
              <div class="subtitle">${subtitle}</div>
            </div>
            <div class="controllers">
              <div class="controller ${system.controllerIndexes.includes("1") ? "on" : ""}">
                <div class="indicator"></div>
                <div class="label">P1</div>
              </div>
              <div class="controller ${system.controllerIndexes.includes("2") ? "on" : ""}">
                <div class="indicator"></div>
                <div class="label">P2</div>
              </div>
              <div class="controller ${system.controllerIndexes.includes("3") ? "on" : ""}">
                <div class="indicator"></div>
                <div class="label">P3</div>
              </div>
              <div class="controller ${system.controllerIndexes.includes("4") ? "on" : ""}">
                <div class="indicator"></div>
                <div class="label">P4</div>
              </div>
            </div>
          </div>

          <div class="footer">
            <div class="speaker">
              <div class="slot"></div>
              <div class="slot"></div>
              <div class="slot"></div>
              <div class="slot"></div>
              <div class="slot"></div>
              <div class="slot"></div>
            </div>
            <div class="system-info">BATOCERA 41 · 12d UP</div>
            <div class="power-indicator"></div>
          </div>
        </div>
      </ha-card>

      <ha-dialog
        @closed=${() => this.#closeMoreInfo()}
        .open=${this._moreInfoOpen}
        header-title="${title}"
        header-subtitle="${subtitle}"
      >
        <b2m-more-info
          .cardState=${cardState}
          .hass=${this.#hass}
          .stats=${this.#getStatsEntities()}
          @button-press=${(event: CustomEvent<BatoceraButtonAction>) => this.#runAction(event.detail)}
        ></b2m-more-info>
      </ha-dialog>
    `
  }
}
