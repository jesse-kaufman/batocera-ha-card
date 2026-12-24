/** @file Below the card's screen: title, controller indicators, load meter and system info. */

import { html, nothing, type TemplateResult } from "lit"
import { SPEAKER_SLOTS } from "../config"
import type { CardState } from "../models/CardState"

/** Controller indexes with an indicator. */
const CONTROLLER_INDEXES = ["1", "2", "3", "4"]

/** Values and callbacks for the footer. */
interface FooterProps {
  footerText: string
  /** CPU load percentage; NaN when unknown. */
  load: number
  onLoadClick(): void
}

/**
 * Renders the load meter. Any load lights at least one slot; none are lit when the load is unknown
 * (e.g. the system is off).
 *
 * @param props Footer values and callbacks.
 * @returns Load meter template.
 */
const renderLoadMeter = (props: FooterProps): TemplateResult => {
  const { load } = props
  const hasLoad = Number.isFinite(load)
  const lit = hasLoad
    ? Math.min(Math.max(Math.ceil((load / 100) * SPEAKER_SLOTS), 0), SPEAKER_SLOTS)
    : 0
  return html`
    <div
      class="speaker"
      title=${hasLoad ? `CPU ${Math.round(load)}%` : nothing}
      @click=${(event: Event): void => {
        event.stopPropagation() // Prevent card's own click handler from opening dialog to default tab
        props.onLoadClick()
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
 * Renders controller indicators.
 *
 * @param controllerIndexes List of connected controller indexes.
 * @returns HTML for controller indicators.
 */
const renderControllerIndicators = (controllerIndexes: string[]): TemplateResult[] =>
  CONTROLLER_INDEXES.map(
    (index) => html`
      <div class="controller ${controllerIndexes.includes(index) ? "on" : ""}">
        <div class="indicator"></div>
        <div class="label">P${index}</div>
      </div>
    `
  )

/**
 * Renders the title, subtitle and connected controller indicators.
 *
 * @param cardState State to take the title and controllers from.
 * @returns Primary info template.
 */
export const renderPrimaryInfo = (cardState: CardState): TemplateResult => {
  const { title, subtitle, system } = cardState
  return html`
    <div class="primary-info">
      <div class="game-info">
        <div class="title">${title === "Unknown" ? "Batocera" : title}</div>
        <div class="subtitle">${subtitle}</div>
      </div>
      <div class="controllers">${renderControllerIndicators(system.controllerIndexes)}</div>
    </div>
  `
}

/**
 * Renders the footer.
 *
 * @param props Footer values and callbacks.
 * @returns Footer template.
 */
export const renderFooter = (props: FooterProps): TemplateResult => html`
  <div class="footer">
    ${renderLoadMeter(props)}
    <div class="system-info">${props.footerText}</div>
    <div class="power-indicator"></div>
  </div>
`
