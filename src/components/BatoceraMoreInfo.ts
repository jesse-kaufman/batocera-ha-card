/** @file More info dialog. */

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
import { html, LitElement, type TemplateResult } from "lit"
import { property } from "lit/decorators.js"
import type { SystemStateEntity } from "../types"

/**
 * More info dialog component.
 */
class BatoceraMoreInfo extends LitElement {
  /** State sensor object. */
  @property({ attribute: false }) public stateObj!: SystemStateEntity

  /**
   * Dispatches `button-press` event for given button action.
   *
   * @param action Action for pressed button.
   */
  #onButtonPress(action: string): void {
    this.dispatchEvent(
      new CustomEvent("button-press", {
        detail: { action },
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
    const { attributes } = this.stateObj
    return html`
      <div class="card-content">
        <ha-control-button-group class="actions">
          <ha-control-button class="quit" @click=${() => this.#onButtonPress("quit")}>
            <ha-svg-icon .path=${mdiClose}></ha-svg-icon>
            <div>Quit Game</div>
          </ha-control-button>
          <ha-control-button class="shutdown" @click=${() => this.#onButtonPress("shutdown")}>
            <ha-svg-icon .path=${mdiPower}></ha-svg-icon>
            <div>Shutdown</div>
          </ha-control-button>
          <ha-control-button class="reboot" @click=${() => this.#onButtonPress("reboot")}>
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
              supporting-text="${Object.values(this.stateObj._controllers()).join(", ") ||
              "No controllers connected"}"
            >
              <ha-svg-icon slot="start" .path=${mdiControllerClassic}></ha-svg-icon>
            </ha-list-item-base>
            <ha-list-item-base
              headline="Last game start"
              supporting-text="${attributes.last_game_start
                ? new Date(attributes.last_game_start).toLocaleString()
                : "unknown"}"
            >
              <ha-svg-icon slot="start" .path=${mdiClock}></ha-svg-icon>
            </ha-list-item-base>
            <ha-list-item-base
              headline="Last game start"
              supporting-text="${attributes.last_game_end
                ? new Date(attributes.last_game_end).toLocaleString()
                : "unknown"}"
            >
              <ha-svg-icon slot="start" .path=${mdiClock}></ha-svg-icon>
            </ha-list-item-base>
            ${systemState !== "Playing" && this._lastSession()
              ? html`
                  <ha-list-item-base headline="Last gaming session" supporting-text="${this._lastSession()}">
                    <ha-svg-icon slot="start" .path=${mdiClock}></ha-svg-icon>
                  </ha-list-item-base>
                `
              : nothing}
            ${this._value("achievements")
              ? html`
                  <ha-list-item-base headline="Achievements" supporting-text="${this._value("achievements")}">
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
    `
  }
}
customElements.define("b2m-more-info", BatoceraMoreInfo)
