/** @file Batocera2MQTT Home Assistant card. */

// oxlint-disable max-lines

import { LitElement, html, nothing, unsafeCSS, type TemplateResult } from "lit"
import { customElement, state } from "lit/decorators.js"
import { unsafeHTML } from "lit/directives/unsafe-html.js"
import gridSvg from "./assets/images/grid.svg"
import { ControllerComponent } from "./components/ControllerComponent"
import { MoreInfoComponent } from "./components/MoreInfoComponent"
import { CARD_SIZE, CARD_SIZE_WIDE, MIN_COLUMNS, SPEAKER_SLOTS } from "./config"
import { registerFonts } from "./fonts"
import { icons } from "./icons"
import { CardState } from "./models/CardState"
import { getAspectRatio, runAction, notify, toCssColor, validateConfig } from "./utils/cardUtils"
import { getConfigForm, getStubConfig } from "./utils/configForm"
import { applyOverrides, listEntityIds, resolveEntityIds } from "./utils/entityResolver"
import { toUpperFirst } from "./utils/formattingUtils"
import cardCss from "./assets/styles/card.css"
import cardControllerCss from "./assets/styles/card/controller.css"
import cardFooterCss from "./assets/styles/card/footer.css"
import cardScreenCoverWrapCss from "./assets/styles/card/screen-cover-wrap.css"
import cardScreenDefaultBgCss from "./assets/styles/card/screen-default-bg.css"
import cardScreenCss from "./assets/styles/card/screen.css"
import dialogCss from "./assets/styles/dialog.css"
import actionsCss from "./assets/styles/dialog/actions.css"
import dialogHeroCss from "./assets/styles/dialog/hero.css"
import dialogTabActivityCss from "./assets/styles/dialog/tab-activity.css"
import dialogTabGameCss from "./assets/styles/dialog/tab-game.css"
import dialogTabPerformanceCss from "./assets/styles/dialog/tab-performance.css"
import dialogTabSystemCss from "./assets/styles/dialog/tab-system.css"
import dialogTabsCss from "./assets/styles/dialog/tabs.css"
import type {
  BatoceraCardConfig,
  SystemStateEntity,
  EntityConfigKey,
  HomeAssistant,
  CustomCard,
  ButtonConfigKey,
  BatoceraButtonAction,
  ConfigForm,
  ImageEntities,
  NamedEntity,
  RemoteInput,
  ResolvedEntityIds,
  StatsEntities,
  Tab,
} from "./types"
import type { HassEntityStateBase } from "home-assistant-js-websocket"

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
  preview: true,
})

console.info(`%c BATOCERA-CARD %c ${__VERSION__}`, "background:#333;color:#fff", "")

customElements.define("b2m-more-info", MoreInfoComponent)
customElements.define("b2m-controller", ControllerComponent)

/**
 * Stops an event from the card's dialog reaching the page. Events from ha-dialog bubble out of the
 * card, and when the card is inside another dialog, such as the preview in HA's card editor, that
 * dialog would take them as its own: closing this one would close it too.
 *
 * @param event Dialog event.
 */
const stopPropagation = (event: Event): void => {
  event.stopPropagation()
}
registerFonts()

/** Grid SVG, parsed once and reused for the screen's ceiling and floor. */
const grid = unsafeHTML(gridSvg)

/**
 * Cover shapes burned into the screen when off, as width / height, and how worn in each is (how
 * often that shape was on screen): box art, discs, cartridges and the default image.
 */
const BURN_IN_COVERS: { ratio: string; wear: number }[] = [
  { ratio: "3 / 4", wear: 1 },
  { ratio: "5 / 7", wear: 0.8 },
  { ratio: "7 / 10", wear: 0.6 },
  { ratio: "1", wear: 0.7 },
  { ratio: "4 / 3", wear: 0.5 },
  { ratio: "11 / 8", wear: 0.35 },
  { ratio: "16 / 9", wear: 0.25 },
]

/**
 * Burn-in shown where the cover would be when off: ghosts of covers and platform logos shown all
 * day.
 */
const burnIn = html`
  <div class="cover-wrap burn-in" aria-hidden="true">
    <div class="ghost ghost-logo"></div>
    ${BURN_IN_COVERS.map(
      ({ ratio, wear }) => html`
        <div class="ghost ghost-cover" style="--ratio: ${ratio}; --wear: ${wear}"></div>
      `
    )}
  </div>
`

/**
 * Batocera2MQTT card class.
 */
@customElement("batocera-card")
export class BatoceraCard extends LitElement {
  /** Home Assistant card configuration. */
  @state() private accessor _config: BatoceraCardConfig | undefined
  /** Controls visibility of more info dialog. */
  @state() private accessor _moreInfoOpen = false
  /** Controls visibility of the controller pad below the screen. */
  @state() private accessor _controllerOpen = false

  /** Home Assistant instance. */
  #hass?: HomeAssistant
  /** List entities being watched for state changes. */
  #watched: string[] = []
  /** Entity IDs resolved from config overrides and the main sensor's device. */
  #resolved: ResolvedEntityIds | undefined
  /** Entity registry `#resolved` was resolved from; resolved again when it changes. */
  #resolvedFrom: HomeAssistant["entities"] | undefined
  /** Holds interval timer ID for connected callback. */
  #callbackTimer?: ReturnType<typeof setInterval>

  /** Custom styles for Batocera2MQTT card. */
  public static override readonly styles = unsafeCSS(
    [
      cardCss,
      cardScreenCoverWrapCss,
      cardScreenDefaultBgCss,
      dialogCss,
      dialogHeroCss,
      actionsCss,
      dialogTabsCss,
      dialogTabGameCss,
      dialogTabActivityCss,
      dialogTabPerformanceCss,
      dialogTabSystemCss,
      cardFooterCss,
      cardScreenCss,
      cardControllerCss,
    ].join("\n")
  )

  /**
   * Gets the visual editor definition.
   *
   * @returns Visual editor schema, labels, and validation.
   */
  public static getConfigForm(): ConfigForm {
    return getConfigForm()
  }

  /**
   * Gets the config used when the card is added from the card picker.
   *
   * @param hass Home Assistant instance.
   * @returns Card config with the Batocera sensor pre-filled when one is found.
   */
  public static getStubConfig(hass: HomeAssistant): Omit<BatoceraCardConfig, "type"> {
    return getStubConfig(hass)
  }

  /**
   * Initializes `this._config` and `this._watched`.
   *
   * @param config Card configuration from YAML.
   */
  public setConfig(config: BatoceraCardConfig): void {
    validateConfig(config)
    this._config = { name: "Batocera", ...config }
    this.#resolved = undefined
    if (this.#hass) this.#resolve(this.#hass)
  }

  /**
   * Sets or updates `this._hass`.
   *
   * @param hass Home Assistant instance.
   */
  public set hass(hass: HomeAssistant | undefined) {
    if (hass == null) return
    const prev = this.#hass
    this.#hass = hass
    const previousResolved = this.#resolved
    this.#resolve(hass)
    if (
      !prev ||
      this.#resolved !== previousResolved ||
      this.#watched.some((id) => prev.states[id] !== hass.states[id])
    ) {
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
   * Estimated card height for masonry view, in 50px units; shorter with a 16:9 screen.
   *
   * @returns Card size for card.
   */
  public getCardSize(): number {
    return getAspectRatio(this._config) === "16:9" ? CARD_SIZE_WIDE : CARD_SIZE
  }

  /**
   * Sections view sizing: full width by default, with a minimum so the card doesn't get cramped.
   * Rows are left automatic, as the card's height follows its width.
   *
   * @returns Grid options for card.
   */
  // oxlint-disable-next-line class-methods-use-this -- HA calls it on the card instance
  public getGridOptions(): { columns: number; min_columns: number } {
    return { columns: 12, min_columns: MIN_COLUMNS }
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
   * Resolves entity IDs when first needed and whenever the entity registry changes, and updates the
   * list of watched entities.
   *
   * @param hass Home Assistant instance.
   */
  #resolve(hass: HomeAssistant): void {
    if (!this._config || (this.#resolved && this.#resolvedFrom === hass.entities)) return
    this.#resolved = resolveEntityIds(hass, this._config)
    this.#resolvedFrom = hass.entities
    this.#watched = [this._config.entity, ...listEntityIds(this.#resolved)]
  }

  /**
   * Gets HomeAssistant entity object based on configuration key.
   *
   * @param key Configuration key to look up.
   * @returns Entity object or null if not configured or found.
   */
  #getEntityByKey(key: EntityConfigKey): HassEntityStateBase | null {
    const id = this.#resolved?.entities[key]
    return id == null ? null : (this.#hass?.states[id] ?? null)
  }

  /**
   * Gets image entities for the card picture.
   *
   * @returns Image entities by config key.
   */
  #getImageEntities(): ImageEntities {
    return {
      current_game_cover: this.#getEntityByKey("current_game_cover"),
      current_platform_logo: this.#getEntityByKey("current_platform_logo"),
      selected_game_cover: this.#getEntityByKey("selected_game_cover"),
      screensaver_image: this.#getEntityByKey("screensaver_image"),
      game_backdrop: this.#getEntityByKey("game_backdrop"),
      screenshot: this.#getEntityByKey("screenshot"),
    }
  }

  /**
   * Gets system stats entities for the more info dialog.
   *
   * @returns System stats entities by config key.
   */
  #getStatsEntities(): StatsEntities {
    return {
      cpu_load: this.#getEntityByKey("cpu_load"),
      load_average: this.#getEntityByKey("load_average"),
      memory_used: this.#getEntityByKey("memory_used"),
      data_free_space: this.#getEntityByKey("data_free_space"),
      temperatures: this.#getNamedEntities(this.#resolved?.temperatures ?? []),
    }
  }

  /**
   * Gets entities with their names, leaving out the device name HA puts in front (e.g. "Batocera
   * CPU temperature" becomes "CPU temperature"). The main sensor has no name of its own, so its
   * friendly name is the device name.
   *
   * @param ids Entity IDs.
   * @returns Entities that exist, with their names.
   */
  #getNamedEntities(ids: string[]): NamedEntity[] {
    const deviceName = this._config
      ? this.#hass?.states[this._config.entity]?.attributes.friendly_name
      : undefined
    return ids.flatMap((id) => {
      const entity = this.#hass?.states[id]
      if (entity == null) return []
      const name = entity.attributes.friendly_name ?? id
      const shortName =
        deviceName && name.startsWith(`${deviceName} `) ? name.slice(deviceName.length + 1) : name
      return [{ entity, name: toUpperFirst(shortName) }]
    })
  }

  /**
   * Opens more info dialog.
   *
   * @param tab Tab to open it to.
   */
  #openMoreInfo(tab: Tab = "game"): void {
    this.renderRoot.querySelector<MoreInfoComponent>("b2m-more-info")?.selectTab(tab)
    this._moreInfoOpen = true
  }

  /**
   * Closes more info dialog.
   */
  #closeMoreInfo(): void {
    this._moreInfoOpen = false
  }

  /**
   * Gets the main sensor's device page, for admins only, as the device pages are in settings.
   *
   * @returns Device page path, or null when there's no device or the user isn't an admin.
   */
  #getDevicePath(): string | null {
    if (!this.#hass?.user?.is_admin || !this._config) return null
    const deviceId = this.#hass.entities?.[this._config.entity]?.device_id
    return deviceId == null ? null : `/config/devices/device/${deviceId}`
  }

  /**
   * Closes the dialog and goes to a page in Home Assistant.
   *
   * @param path Page path.
   */
  #navigate(path: string): void {
    this.#closeMoreInfo()
    history.pushState(null, "", path)
    globalThis.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }))
  }

  /**
   * Opens Home Assistant's more info dialog for an entity over this card's dialog, which stays open
   * beneath it, so closing it returns to this card's dialog.
   *
   * @param entityId Entity to show.
   */
  #openEntityMoreInfo(entityId: string): void {
    this.dispatchEvent(
      new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true })
    )
  }

  /**
   * Runs action for given pressed button, showing a toast if it fails.
   *
   * @param buttonKey Configuration key of button pressed.
   */
  #runAction(buttonKey: ButtonConfigKey): void {
    if (!this.#hass) return
    runAction(this.#hass, this.#resolved?.buttons[buttonKey]).catch((err: unknown) => {
      const reason = err instanceof Error ? err.message : String(err)
      notify(this, `Couldn't ${buttonKey}: ${reason}`)
    })
  }

  /**
   * Sends a controller input to Batocera, showing a toast if it fails.
   *
   * @param input Pressed input.
   */
  #sendInput(input: RemoteInput): void {
    if (!this.#hass) return
    runAction(this.#hass, this.#resolved?.remote[input]).catch((err: unknown) => {
      const reason = err instanceof Error ? err.message : String(err)
      notify(this, `Couldn't send ${input}: ${reason}`)
    })
  }

  /**
   * Renders the screen's button that shows or hides the controller pad; not shown when no input
   * buttons were found.
   *
   * @returns Button template, or nothing.
   */
  #renderControllerToggle(): TemplateResult | typeof nothing {
    if (!Object.values(this.#resolved?.remote ?? {}).some((id) => id != null)) return nothing
    return html`
      <button
        class="controller-toggle ${this._controllerOpen ? "active" : ""}"
        aria-label=${this._controllerOpen ? "Hide controller" : "Show controller"}
        aria-expanded=${this._controllerOpen}
        @click=${(event: Event) => {
          // Prevent card's own click handler from opening dialog
          event.stopPropagation()
          this._controllerOpen = !this._controllerOpen
        }}
      >
        <ha-svg-icon .path=${icons.mdiGamepad}></ha-svg-icon>
        <ha-svg-icon
          class="chevron"
          .path=${this._controllerOpen ? icons.mdiChevronUp : icons.mdiChevronDown}
        ></ha-svg-icon>
      </button>
    `
  }

  /**
   * Renders the footer's load meter. Any load lights at least one slot;
   * none are lit when the load is unknown (e.g. the system is off).
   * Clicking it opens the dialog to the performance tab.
   *
   * @returns Load meter template.
   */
  #renderLoadMeter(): TemplateResult {
    const load = Number(this.#getEntityByKey("cpu_load")?.state)
    const hasLoad = Number.isFinite(load)
    const lit = hasLoad
      ? Math.min(Math.max(Math.ceil((load / 100) * SPEAKER_SLOTS), 0), SPEAKER_SLOTS)
      : 0
    return html`
      <div
        class="speaker"
        title=${hasLoad ? `CPU ${Math.round(load)}%` : nothing}
        @click=${(event: Event) => {
          // Prevent card's own click handler from opening dialog to default tab
          event.stopPropagation()
          this.#openMoreInfo("performance")
        }}
      >
        ${Array.from(
          { length: SPEAKER_SLOTS },
          (_, index) => html`
            <div class="slot ${index < lit ? "on" : ""}"></div>
          `
        )}
      </div>
    `
  }

  /**
   * Renders card.
   *
   * @returns Template for card.
   */
  // oxlint-disable-next-line complexity max-lines-per-function
  protected override render(): TemplateResult | typeof nothing {
    if (!this.#hass || !this._config || !this.#resolved) return nothing

    const main = this.#hass.states[this._config.entity] as SystemStateEntity | undefined
    if (main == null) {
      return html`
        <ha-card class="card">
          <ha-alert alert-type="warning">Entity not available: ${this._config.entity}</ha-alert>
        </ha-card>
      `
    }

    const cardState = new CardState(
      applyOverrides(main, this.#resolved, this.#hass),
      this._config.name,
      this.#getImageEntities()
    )
    const {
      stateText,
      title,
      subtitle,
      pictureUrl,
      footerText,
      isGameCover,
      isScreenshot,
      showCollectionTitle,
      gameCountText,
      system,
      platform,
    } = cardState
    const devicePath = this.#getDevicePath()

    return html`
      <ha-card class="card ${this._config.theme === "modern" ? "modern" : ""}">
        <div
          class="${system.state.toLowerCase()} ${platform.id?.toLowerCase()} ${showCollectionTitle ? "collection" : ""}"
          @click=${() => this.#openMoreInfo()}
        >
          <div class="bezel">
            <div
              class="screen ${getAspectRatio(this._config) === "16:9" ? "wide" : ""}"
              style=${this._config.grid_color ? `--base: ${toCssColor(this._config.grid_color)}` : nothing}
            >
              <div class="bg"></div>
              <div class="ceil grid">${grid}</div>
              <div class="floor grid">${grid}</div>
              <div class="horizon"></div>
              ${system.state === "Off" ? burnIn : nothing}
              ${
                pictureUrl && isScreenshot
                  ? html`
                      <div class="cover-wrap screenshot">
                        <img class="blur" src=${pictureUrl} alt="" aria-hidden="true" />
                        <img class="cover" src=${pictureUrl} alt="" />
                      </div>
                    `
                  : pictureUrl
                    ? html`
                        <div class="cover-wrap ${isGameCover ? "game-cover" : "logo"}">
                          <img class="blur" src=${pictureUrl} alt="" aria-hidden="true" />
                          <img class="cover" src=${pictureUrl} alt="" />
                        </div>
                      `
                    : nothing
              }
              ${
                showCollectionTitle
                  ? html`
                      <div class="collection-title">${title}</div>
                    `
                  : nothing
              }
              <div class="state">${stateText}</div>
              ${
                gameCountText
                  ? html`
                      <div class="game-count">${gameCountText}</div>
                    `
                  : nothing
              }
              <div class="overlay"></div>
              <div class="scan-lines"></div>
              ${this.#renderControllerToggle()}
            </div>
          </div>

          ${
            this._controllerOpen
              ? html`
                  <b2m-controller
                    .remote=${this.#resolved.remote}
                    @click=${stopPropagation}
                    @remote-press=${(event: CustomEvent<RemoteInput>) => this.#sendInput(event.detail)}
                    @close=${() => {
                      this._controllerOpen = false
                    }}
                  ></b2m-controller>
                `
              : nothing
          }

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
            ${this.#renderLoadMeter()}
            <div class="system-info">${footerText}</div>
            <div class="power-indicator"></div>
          </div>
        </div>
      </ha-card>

      <ha-dialog
        @opened=${stopPropagation}
        @after-show=${stopPropagation}
        @closed=${(event: Event) => {
          stopPropagation(event)
          this.#closeMoreInfo()
        }}
        .open=${this._moreInfoOpen}
        header-title="${this._config.name ?? "Batocera"}"
      >
        ${
          devicePath
            ? html`
                <ha-icon-button
                  slot="headerActionItems"
                  label="Device"
                  .path=${icons.mdiDevices}
                  @click=${() => this.#navigate(devicePath)}
                ></ha-icon-button>
              `
            : nothing
        }
        <b2m-more-info
          .cardState=${cardState}
          .hass=${this.#hass}
          .stats=${this.#getStatsEntities()}
          .buttons=${this.#resolved.buttons}
          .history=${this.#resolved.history}
          @button-press=${(event: CustomEvent<BatoceraButtonAction>) => this.#runAction(event.detail)}
          @show-entity=${(event: CustomEvent<string>) => this.#openEntityMoreInfo(event.detail)}
        ></b2m-more-info>
      </ha-dialog>
    `
  }
}
