/** @file Registers the card's fonts on the page. */

import pressStart2p from "@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2"

/** ID of the injected style element, so fonts are only registered once per page. */
const STYLE_ID = "batocera-card-fonts"

/**
 * Registers the card's fonts on the page. `@font-face` rules inside a shadow root are ignored by
 * Chrome, so they're added to the document head instead; the card's shadow DOM can then use them by
 * name.
 */
export const registerFonts = (): void => {
  if (document.querySelector(`#${STYLE_ID}`)) return
  const style = document.createElement("style")
  style.id = STYLE_ID
  style.textContent = `
    @font-face {
      font-family: "Press Start 2P";
      font-style: normal;
      font-weight: 400;
      font-display: swap;
      src: url("${pressStart2p}") format("woff2");
    }
  `
  document.head.append(style)
}
