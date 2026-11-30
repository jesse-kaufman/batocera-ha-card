/**
 * @file Controller pad: d-pad, face, shoulder and Select/Start buttons that send inputs to
 *   Batocera.
 */

import { html, LitElement, nothing, type TemplateResult } from "lit"
import { property } from "lit/decorators.js"
import { icons } from "../icons"
import type { RemoteInput, ResolvedEntityIds } from "../types"

/** D-pad directions, with their icon. */
const DPAD: { input: RemoteInput; icon: string; label: string }[] = [
  { input: "up", icon: icons.mdiChevronUp, label: "Up" },
  { input: "left", icon: icons.mdiChevronLeft, label: "Left" },
  { input: "right", icon: icons.mdiChevronRight, label: "Right" },
  { input: "down", icon: icons.mdiChevronDown, label: "Down" },
]

/**
 * Controller pad component. Rendered below the card's screen, so what the inputs do stays in view.
 */
export class ControllerComponent extends LitElement {
  /** Input button entity IDs; inputs without one are disabled. */
  @property({ attribute: false }) public accessor remote: ResolvedEntityIds["remote"] | undefined

  /**
   * Creates render root.
   *
   * @returns Render root node.
   */
  public override createRenderRoot(): typeof this {
    return this
  }

  /**
   * Dispatches `remote-press` for an input, with a light haptic on supported devices.
   *
   * @param input Pressed input.
   */
  #press(input: RemoteInput): void {
    this.dispatchEvent(
      new CustomEvent("haptic", { detail: "light", bubbles: true, composed: true })
    )
    this.dispatchEvent(
      new CustomEvent<RemoteInput>("remote-press", { detail: input, bubbles: true, composed: true })
    )
  }

  /**
   * Dispatches `close` so the card hides the pad.
   */
  #close(): void {
    this.dispatchEvent(new CustomEvent("close", { bubbles: true, composed: true }))
  }

  /**
   * Renders one input button.
   *
   * @param input Input it sends.
   * @param className Button's class, for its shape and place.
   * @param content Label or icon.
   * @param label Accessible label.
   * @returns Button template.
   */
  #renderButton(
    input: RemoteInput,
    className: string,
    content: TemplateResult | string,
    label: string
  ): TemplateResult {
    const isDisabled = this.remote?.[input] == null
    return html`
      <button
        class="pad-button ${className}"
        aria-label=${label}
        title=${isDisabled ? `${label} button not found` : nothing}
        ?disabled=${isDisabled}
        @click=${() => this.#press(input)}
      >
        ${content}
      </button>
    `
  }

  /**
   * Renders the d-pad.
   *
   * @returns D-pad template.
   */
  #renderDpad(): TemplateResult {
    return html`
      <div class="dpad">
        ${DPAD.map(({ input, icon, label }) =>
          this.#renderButton(
            input,
            `dir ${input}`,
            html`
              <ha-svg-icon .path=${icon}></ha-svg-icon>
            `,
            label
          )
        )}
        <div class="center"></div>
      </div>
    `
  }

  /**
   * Renders the pad.
   *
   * @returns Pad template.
   */
  protected override render(): TemplateResult {
    return html`
      <div class="controller-pad">
        <div class="pad-header">
          <span class="pad-title">Controller</span>
          <ha-icon-button
            label="Close"
            .path=${icons.mdiClose}
            @click=${() => this.#close()}
          ></ha-icon-button>
        </div>

        <div class="shoulders">
          ${this.#renderButton("pageup", "shoulder", "L1", "L1 (page up)")}
          ${this.#renderButton("pagedown", "shoulder", "R1", "R1 (page down)")}
        </div>

        <div class="pad-body">
          ${this.#renderDpad()}

          <div class="face">
            ${this.#renderButton("x", "round x", "X", "X")}
            ${this.#renderButton("y", "round y", "Y", "Y")}
            ${this.#renderButton("a", "round a", "A", "A")}
            ${this.#renderButton("b", "round b", "B", "B")}
          </div>
        </div>

        <div class="menu-buttons">
          ${this.#renderButton("select", "pill", "Select", "Select")}
          ${this.#renderButton("start", "pill", "Start", "Start")}
        </div>
      </div>
    `
  }
}
