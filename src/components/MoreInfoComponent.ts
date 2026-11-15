/** @file More info dialog. */

import { html, LitElement, nothing, type TemplateResult } from "lit"
import { property } from "lit/decorators.js"
import { icons } from "../icons"
import type { CardState } from "../models/CardState"
import type {
  BatoceraButtonAction,
  DataFreeSpaceEntity,
  HomeAssistant,
  MemoryUsedEntity,
  ResolvedEntityIds,
  StatsEntities,
} from "../types"
import type { HassEntityBase } from "home-assistant-js-websocket"

/** Label and icon for each action button, in display order; the action is also its CSS class. */
const BUTTONS: { action: BatoceraButtonAction; label: string; icon: string }[] = [
  { action: "quit", label: "Quit Game", icon: icons.mdiClose },
  { action: "shutdown", label: "Shutdown", icon: icons.mdiPower },
  { action: "reboot", label: "Restart", icon: icons.mdiRestart },
]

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
   * Formats an entity's state with Home Assistant's formatter (units, precision, locale), falling back to
   * the raw state.
   *
   * @param entity Entity to format.
   * @returns Formatted state.
   */
  #formatState(entity: HassEntityBase): string {
    return this.hass?.formatEntityState?.(entity) ?? entity.state
  }

  /**
   * Gets supporting text for the memory used sensor: percent used and free memory.
   *
   * @param entity Memory used entity.
   * @returns Supporting text.
   */
  #memoryText(entity: MemoryUsedEntity): string {
    const available = Number(entity.attributes.available_mb)
    const used = this.#formatState(entity)
    return Number.isFinite(available) ? `${used} used · ${Math.round(available)} MB free` : `${used} used`
  }

  /**
   * Gets supporting text for the data partition free space sensor: free space out of total.
   *
   * @param entity Data partition free space entity.
   * @returns Supporting text.
   */
  #diskText(entity: DataFreeSpaceEntity): string {
    const total = Number(entity.attributes.total_gib)
    const free = this.#formatState(entity)
    return Number.isFinite(total) ? `${free} free of ${total.toFixed(1)} GiB` : `${free} free`
  }

  /**
   * Renders a list row for an entity, or nothing when the entity isn't configured.
   *
   * @param entity Entity to render, or null when not configured.
   * @param headline Row headline.
   * @param icon Icon path.
   * @param format Formats the entity for the supporting text; defaults to its formatted state.
   * @returns Row template, or nothing.
   */
  #entityRow<T extends HassEntityBase>(
    entity: T | null | undefined,
    headline: string,
    icon: string,
    format: (entity: T) => string = (stateObj) => this.#formatState(stateObj)
  ): TemplateResult | typeof nothing {
    if (entity == null) return nothing
    return html`
      <ha-list-item-base headline=${headline} supporting-text=${format(entity)}>
        <ha-svg-icon slot="start" .path=${icon}></ha-svg-icon>
      </ha-list-item-base>
    `
  }

  /**
   * Renders a list row with fixed text, or nothing when there is no text.
   *
   * @param text Supporting text, or null.
   * @param headline Row headline.
   * @param icon Icon path.
   * @returns Row template, or nothing.
   */
  // oxlint-disable-next-line class-methods-use-this
  #textRow(text: string | null, headline: string, icon: string): TemplateResult | typeof nothing {
    if (text == null) return nothing
    return html`
      <ha-list-item-base headline=${headline} supporting-text=${text}>
        <ha-svg-icon slot="start" .path=${icon}></ha-svg-icon>
      </ha-list-item-base>
    `
  }

  /**
   * Renders action buttons that have an entity, or nothing when none do or the system is off, asleep or
   * rebooting.
   *
   * @returns Action buttons template, or nothing.
   */
  #renderButtons(): TemplateResult | typeof nothing {
    if (this.cardState.system.isPowerState) return nothing
    const available = BUTTONS.filter(({ action }) => this.buttons?.[action] != null)
    if (available.length === 0) return nothing

    return html`
      <ha-control-button-group class="actions">
        ${available.map(
          ({ action, label, icon }) => html`
            <ha-control-button class=${action} @click=${() => this.#onButtonPress(action)}>
              <ha-svg-icon .path=${icon}></ha-svg-icon>
              <div>${label}</div>
            </ha-control-button>
          `
        )}
      </ha-control-button-group>
    `
  }

  /**
   * Gets host text: hardware model and Batocera version, leaving out parts that are unknown.
   *
   * @returns Host text, or null when both are unknown.
   */
  #hostText(): string | null {
    const { model, version } = this.cardState.system
    const parts = [model, version == null ? null : `Batocera ${version}`].filter((part) => part != null)
    return parts.length === 0 ? null : parts.join(" · ")
  }

  /**
   * Renders the system section (host and stats), or nothing when there is nothing to show.
   *
   * @returns System template, or nothing.
   */
  #renderSystem(): TemplateResult | typeof nothing {
    const host = this.#hostText()
    const { cpu_load, memory_used, data_free_space, temperature } = this.stats ?? {}
    if (host == null && ![cpu_load, memory_used, data_free_space, temperature].some(Boolean)) return nothing

    return html`
      <ha-card class="details" header="System">
        <ha-list-base aria-label="System">
          ${this.#textRow(host, "Host", icons.mdiInformationOutline)}
          ${this.#entityRow(cpu_load, "CPU load", icons.mdiCpu64Bit)}
          ${this.#entityRow(temperature, "Temperature", icons.mdiThermometer)}
          ${this.#entityRow(memory_used, "Memory", icons.mdiMemory, (stateObj) => this.#memoryText(stateObj))}
          ${this.#entityRow(data_free_space, "Data partition", icons.mdiHarddisk, (stateObj) => this.#diskText(stateObj))}
        </ha-list-base>
      </ha-card>
    `
  }

  /**
   * Renders the collapsed diagnostics section, or nothing when there are no settings changes to show.
   *
   * @returns Diagnostics template, or nothing.
   */
  #renderDiagnostics(): TemplateResult | typeof nothing {
    const { lastSettingsChange, lastControlMappingChange } = this.cardState.system
    if (lastSettingsChange == null && lastControlMappingChange == null) return nothing

    return html`
      <ha-expansion-panel class="details" header="Diagnostics" outlined>
        <ha-list-base aria-label="Diagnostics">
          ${this.#textRow(lastSettingsChange?.toLocaleString() ?? null, "Last settings change", icons.mdiCog)}
          ${this.#textRow(
            lastControlMappingChange?.toLocaleString() ?? null,
            "Last control mapping change",
            icons.mdiControllerClassic
          )}
        </ha-list-base>
      </ha-expansion-panel>
    `
  }

  /**
   * Renders component.
   *
   * @returns Component template.
   */
  // oxlint-disable-next-line class-methods-use-this max-lines-per-function
  public override render(): TemplateResult {
    const { system, platform, game } = this.cardState
    return html`
      <div class="card-content">
        ${this.#renderButtons()}

        <ha-card class="details">
          <ha-list-base aria-label="Device info">
            <ha-list-item-base headline="Current game" supporting-text="${game.current}">
              <ha-svg-icon slot="start" .path=${icons.mdiGamepad}></ha-svg-icon>
            </ha-list-item-base>
            <ha-list-item-base headline="Selected game" supporting-text="${game.selected}">
              <ha-svg-icon slot="start" .path=${icons.mdiConsole}></ha-svg-icon>
            </ha-list-item-base>
            <ha-list-item-base headline="Selected platform" supporting-text="${platform.name}">
              <ha-svg-icon slot="start" .path=${icons.mdiConsole}></ha-svg-icon>
            </ha-list-item-base>
            <ha-list-item-base headline="Connected controllers" supporting-text="${system.controllerList}">
              <ha-svg-icon slot="start" .path=${icons.mdiControllerClassic}></ha-svg-icon>
            </ha-list-item-base>
            <ha-list-item-base
              headline="Last game start"
              supporting-text="${game.lastStart?.toLocaleString() ?? "unknown"}"
            >
              <ha-svg-icon slot="start" .path=${icons.mdiClock}></ha-svg-icon>
            </ha-list-item-base>
            ${
              system.state !== "Playing" && game.lastSession
                ? html`
                    <ha-list-item-base headline="Last gaming session" supporting-text="${game.lastSession}">
                      <ha-svg-icon slot="start" .path=${icons.mdiClock}></ha-svg-icon>
                    </ha-list-item-base>
                  `
                : nothing
            }
            ${
              game.lastAchievement && game.lastAchievementAt
                ? html`
                    <ha-list-item-base
                      headline="Achievements"
                      supporting-text="${game.lastAchievementAt.toLocaleString()}"
                    >
                      <ha-svg-icon slot="start" .path=${icons.mdiTrophyAward}></ha-svg-icon>
                    </ha-list-item-base>
                  `
                : nothing
            }
          </ha-list-base>
        </ha-card>

        ${this.#renderSystem()} ${this.#renderDiagnostics()}
      </div>
    `
  }
}
