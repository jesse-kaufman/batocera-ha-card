/** @file Card styles, joined in cascade order. */

import { unsafeCSS } from "lit"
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

/** Styles for the card and everything rendered inside it, including the dialog. */
export const cardStyles = unsafeCSS(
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
