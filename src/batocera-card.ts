/** @file Batocera2MQTT Home Assistant card. */

import { LitElement, html, nothing, type TemplateResult } from "lit"
import { customElement, state } from "lit/decorators.js"
import { CARD_SIZE, CARD_SIZE_WIDE, MIN_COLUMNS } from "./config"
import { CardState } from "./models/CardState"
import { register } from "./register"
import { cardStyles } from "./styles"
import { renderDialog } from "./templates/dialog"
import { renderFooter, renderPrimaryInfo } from "./templates/footer"
import { renderScreen } from "./templates/screen"
import {
  getAspectRatio,
  notify,
  runAction,
  stopPropagation,
  validateConfig,
} from "./utils/cardUtils"
import { getConfigForm, getStubConfig } from "./utils/configForm"
import {
  getDevicePath,
  getEntityByKey,
  getImageEntities,
  getStatsEntities,
} from "./utils/entityLookup"
import { applyOverrides, listEntityIds, resolveEntityIds } from "./utils/entityResolver"
import type { MoreInfoComponent } from "./components/MoreInfoComponent"
import type {
  BatoceraCardConfig,
  ButtonConfigKey,
  ConfigForm,
  HomeAssistant,
  RemoteInput,
  ResolvedEntityIds,
  SystemStateEntity,
  Tab,
} from "./types"

declare global {
  interface HTMLElementTagNameMap {
    "batocera-card": BatoceraCard
  }
}

register()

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
  public static override readonly styles = cardStyles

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
   * Renders the controller pad.
   *
   * @param remote Input button entity IDs.
   * @returns Controller pad template.
   */
  #renderController(remote: ResolvedEntityIds["remote"]): TemplateResult {
    return html`
      <b2m-controller
        .remote=${remote}
        @click=${stopPropagation}
        @remote-press=${(event: CustomEvent<RemoteInput>): void => this.#sendInput(event.detail)}
      ></b2m-controller>
    `
  }

  /**
   * Renders card.
   *
   * @returns Template for card.
   */
  // oxlint-disable-next-line max-lines-per-function
  protected override render(): TemplateResult | typeof nothing {
    const hass = this.#hass
    const config = this._config
    const resolved = this.#resolved
    if (!hass || !config || !resolved) return nothing

    const main = hass.states[config.entity] as SystemStateEntity | undefined
    if (main == null) {
      return html`
        <ha-card class="card">
          <ha-alert alert-type="warning">Entity not available: ${config.entity}</ha-alert>
        </ha-card>
      `
    }

    const cardState = new CardState(
      applyOverrides(main, resolved, hass),
      config.name,
      getImageEntities(hass, resolved)
    )
    const { system, platform, showCollectionTitle } = cardState

    return html`
      <ha-card class="card ${config.theme === "modern" ? "modern" : ""}">
        <div
          class="${system.state.toLowerCase()} ${platform.id?.toLowerCase()} ${showCollectionTitle ? "collection" : ""}"
          @click=${(): void => this.#openMoreInfo()}
        >
          ${renderScreen({
            config,
            cardState,
            remote: resolved.remote,
            controllerOpen: this._controllerOpen,
            onToggleController: () => {
              this._controllerOpen = !this._controllerOpen
            },
          })}
          ${this._controllerOpen ? this.#renderController(resolved.remote) : nothing}
          ${renderPrimaryInfo(cardState)}
          ${renderFooter({
            footerText: cardState.footerText,
            load: Number(getEntityByKey(hass, resolved, "cpu_load")?.state),
            onLoadClick: () => this.#openMoreInfo("performance"),
          })}
        </div>
      </ha-card>

      ${renderDialog({
        open: this._moreInfoOpen,
        name: config.name,
        devicePath: getDevicePath(hass, config.entity),
        cardState,
        hass,
        stats: getStatsEntities(hass, resolved, config.entity),
        resolved,
        onClosed: () => this.#closeMoreInfo(),
        onNavigate: (path) => this.#navigate(path),
        onButtonPress: (action) => this.#runAction(action),
        onShowEntity: (entityId) => this.#openEntityMoreInfo(entityId),
      })}
    `
  }
}
