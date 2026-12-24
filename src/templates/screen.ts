/** @file Card's TV screen: background grid, picture, state text and controller toggle. */

import { html, nothing, type TemplateResult } from "lit"
import { unsafeHTML } from "lit/directives/unsafe-html.js"
import gridSvg from "../assets/images/grid.svg"
import { icons } from "../icons"
import { getAspectRatio, toCssColor } from "../utils/cardUtils"
import type { CardState } from "../models/CardState"
import type { BatoceraCardConfig, MaybeTemplateResult, ResolvedEntityIds } from "../types"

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

/** Values and callbacks for the screen. */
interface ScreenProps {
  config: BatoceraCardConfig
  cardState: CardState
  /** Controller input buttons; the controller toggle is hidden when none were found. */
  remote: ResolvedEntityIds["remote"]
  controllerOpen: boolean
  onToggleController(): void
}

/**
 * Renders the button that shows or hides the controller pad; not shown when no input buttons were
 * found.
 *
 * @param props Screen values and callbacks.
 * @returns Button template, or nothing.
 */
const renderControllerToggle = (props: ScreenProps): MaybeTemplateResult => {
  const { remote, controllerOpen } = props
  if (!Object.values(remote).some((id) => id != null)) return nothing
  return html`
    <button
      class="controller-toggle ${controllerOpen ? "active" : ""}"
      aria-label=${controllerOpen ? "Hide controller" : "Show controller"}
      aria-expanded=${controllerOpen}
      @click=${(event: Event): void => {
        // Prevent card's own click handler from opening dialog
        event.stopPropagation()
        props.onToggleController()
      }}
    >
      <ha-svg-icon .path=${icons.mdiGamepad}></ha-svg-icon>
      <ha-svg-icon
        class="chevron"
        .path=${controllerOpen ? icons.mdiChevronUp : icons.mdiChevronDown}
      ></ha-svg-icon>
    </button>
  `
}

/**
 * Renders the picture: a screenshot filling the screen, or a game cover or platform logo.
 *
 * @param cardState State to take the picture from.
 * @returns Picture template, or nothing when there's no picture.
 */
const renderPicture = (cardState: CardState): MaybeTemplateResult => {
  const { pictureUrl, isScreenshot, isGameCover } = cardState
  if (!pictureUrl) return nothing
  const kind = isScreenshot ? "screenshot" : isGameCover ? "game-cover" : "logo"
  return html`
    <div class="cover-wrap ${kind}">
      <img class="blur" src=${pictureUrl} alt="" aria-hidden="true" />
      <img class="cover" src=${pictureUrl} alt="" />
    </div>
  `
}

/**
 * Renders collection title.
 *
 * @param showCollectionTitle True To render title, otherwise false.
 * @param title Collection title text.
 * @returns Collection title HTML or nothing if `showCollectionTitle` is false.
 */
const renderCollectionTitle = (showCollectionTitle: boolean, title: string): MaybeTemplateResult =>
  showCollectionTitle
    ? html`
        <div class="collection-title">${title}</div>
      `
    : nothing

/**
 * Renders game count.
 *
 * @param gameCountText Text to display for game count or null if none.
 * @returns Game count HTML or nothing if parameter is null.
 */
const renderGameCountText = (gameCountText: string | null): MaybeTemplateResult =>
  gameCountText
    ? html`
        <div class="game-count">${gameCountText}</div>
      `
    : nothing

/**
 * Renders the screen and its bezel.
 *
 * @param props Screen values and callbacks.
 * @returns Screen template.
 */
export const renderScreen = (props: ScreenProps): TemplateResult => {
  const { config, cardState } = props
  const { stateText, title, showCollectionTitle, gameCountText, system } = cardState
  return html`
    <div class="bezel">
      <div
        class="screen ${getAspectRatio(config) === "16:9" ? "wide" : ""}"
        style=${config.grid_color ? `--base: ${toCssColor(config.grid_color)}` : nothing}
      >
        <div class="bg"></div>
        <div class="ceil grid">${grid}</div>
        <div class="floor grid">${grid}</div>
        <div class="horizon"></div>
        ${system.state === "Off" ? burnIn : nothing} ${renderPicture(cardState)}
        ${renderCollectionTitle(showCollectionTitle, title)}
        <div class="state">${stateText}</div>
        ${renderGameCountText(gameCountText)}
        <div class="overlay"></div>
        <div class="scan-lines"></div>
        ${renderControllerToggle(props)}
      </div>
    </div>
  `
}
