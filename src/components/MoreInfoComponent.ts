/** @file More info dialog. */

import { html, LitElement, nothing, type TemplateResult } from "lit"
import { property } from "lit/decorators.js"
import { icons } from "../icons"
import type { CardState } from "../models/CardState"
import type { BatoceraButtonEntityMap, BatoceraButtonAction } from "../types"

/**
 * More info dialog component.
 */
export class MoreInfoComponent extends LitElement {
  /** State sensor object. */
  @property({ attribute: false }) public cardState!: CardState

  /**
   * Creates render root.
   *
   * @returns Render root node.
   */
  public createRenderRoot(): typeof this {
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
   * Renders component.
   *
   * @returns Component template.
   */
  // oxlint-disable-next-line class-methods-use-this max-lines-per-function
  public render(): TemplateResult {
    const { system, game } = this.cardState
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
            <ha-list-item-base headline="Selected game" supporting-text="${game.current}">
              <ha-svg-icon slot="start" .path=${icons.mdiConsole}></ha-svg-icon>
            </ha-list-item-base>
            <ha-list-item-base headline="Selected system" supporting-text="${system.name}">
              <ha-svg-icon slot="start" .path=${icons.mdiConsole}></ha-svg-icon>
            </ha-list-item-base>
            <ha-list-item-base headline="Selected system icon" supporting-text="${system.icon}">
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
            <ha-list-item-base
              headline="Last game start"
              supporting-text="${game.lastStart?.toLocaleString() ?? "unknown"}"
            >
              <ha-svg-icon slot="start" .path=${icons.mdiClock}></ha-svg-icon>
            </ha-list-item-base>
            ${system.state !== "Playing" && game.lastSession
              ? html`
                  <ha-list-item-base headline="Last gaming session" supporting-text="${game.lastSession}">
                    <ha-svg-icon slot="start" .path=${icons.mdiClock}></ha-svg-icon>
                  </ha-list-item-base>
                `
              : nothing}
            ${game.lastAchievement && game.lastAchievementAt
              ? html`
                  <ha-list-item-base
                    headline="Achievements"
                    supporting-text="${game.lastAchievementAt.toLocaleString()}"
                  >
                    <ha-svg-icon slot="start" .path=${icons.mdiTrophyAward}></ha-svg-icon>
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
    `
  }
}
