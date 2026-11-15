/** @file More info dialog. */

import { html, LitElement, nothing, type TemplateResult } from "lit"
import { property } from "lit/decorators.js"
import { icons } from "../icons"
import type { CardState } from "../models/CardState"
import type {
  BatoceraButtonEntityMap,
  BatoceraButtonAction,
  DataFreeSpaceEntity,
  HomeAssistant,
  MemoryUsedEntity,
  StatsEntities,
} from "../types"
import type { HassEntityBase } from "home-assistant-js-websocket"

/**
 * Formats a timestamp entity's state as a local date and time, falling back to the raw state.
 *
 * @param entity Entity whose state is a timestamp.
 * @returns Formatted timestamp.
 */
const formatTimestamp = (entity: HassEntityBase): string => {
  const date = new Date(entity.state)
  return Number.isNaN(date.getTime()) ? entity.state : date.toLocaleString()
}

/**
 * More info dialog component.
 */
export class MoreInfoComponent extends LitElement {
  /** State sensor object. */
  @property({ attribute: false }) public cardState!: CardState
  /** Home Assistant instance, for formatting entity states. */
  @property({ attribute: false }) public hass?: HomeAssistant
  /** System stats entities; null entries are not shown. */
  @property({ attribute: false }) public stats?: StatsEntities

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
  #onButtonPress(action: keyof BatoceraButtonEntityMap): void {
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
   * Renders the system stats section, or nothing when no stats entities are configured.
   *
   * @returns System stats template, or nothing.
   */
  #renderSystem(): TemplateResult | typeof nothing {
    const { stats } = this
    if (stats == null) return nothing
    const { cpu_load, memory_used, data_free_space, temperature, host } = stats
    if (![cpu_load, memory_used, data_free_space, temperature, host].some(Boolean)) return nothing

    return html`
      <ha-card class="details" header="System">
        <ha-list-base aria-label="System">
          ${this.#entityRow(host, "Host", icons.mdiInformationOutline)}
          ${this.#entityRow(cpu_load, "CPU load", icons.mdiCpu64Bit)}
          ${this.#entityRow(temperature, "Temperature", icons.mdiThermometer)}
          ${this.#entityRow(memory_used, "Memory", icons.mdiMemory, (stateObj) => this.#memoryText(stateObj))}
          ${this.#entityRow(data_free_space, "Data partition", icons.mdiHarddisk, (stateObj) => this.#diskText(stateObj))}
        </ha-list-base>
      </ha-card>
    `
  }

  /**
   * Renders the collapsed diagnostics section, or nothing when no diagnostics entities are configured.
   *
   * @returns Diagnostics template, or nothing.
   */
  #renderDiagnostics(): TemplateResult | typeof nothing {
    const settings = this.stats?.settings_changed
    const controls = this.stats?.controls_changed
    if (settings == null && controls == null) return nothing

    return html`
      <ha-expansion-panel class="details" header="Diagnostics" outlined>
        <ha-list-base aria-label="Diagnostics">
          ${this.#entityRow(settings, "Last settings change", icons.mdiCog, formatTimestamp)}
          ${this.#entityRow(
            controls,
            "Last control mapping change",
            icons.mdiControllerClassic,
            formatTimestamp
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
        <ha-control-button-group class="actions">
          <ha-control-button class="quit" @click=${() => this.#onButtonPress("quit")}>
            <ha-svg-icon .path=${icons.mdiClose}></ha-svg-icon>
            <div>Quit Game</div>
          </ha-control-button>
          <ha-control-button class="shutdown" @click=${() => this.#onButtonPress("shutdown")}>
            <ha-svg-icon .path=${icons.mdiPower}></ha-svg-icon>
            <div>Shutdown</div>
          </ha-control-button>
          <ha-control-button class="reboot" @click=${() => this.#onButtonPress("reboot")}>
            <ha-svg-icon .path=${icons.mdiRestart}></ha-svg-icon>
            <div>Restart</div>
          </ha-control-button>
        </ha-control-button-group>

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
