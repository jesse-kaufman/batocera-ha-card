/** @file Registers the card with Home Assistant, along with its fonts and inner components. */

import { ControllerComponent } from "./components/ControllerComponent"
import { MoreInfoComponent } from "./components/MoreInfoComponent"
import { registerFonts } from "./fonts"
import type { CustomCard } from "./types"

declare const __VERSION__: string

declare global {
  interface Window {
    customCards?: CustomCard[]
  }
}

/**
 * Adds the card to HA's card picker, and defines its inner components and fonts.
 */
export const register = (): void => {
  // @ts-expect-error typeof globalThis has no index signature
  globalThis.customCards ??= [] as CustomCard[]
  // @ts-expect-error typeof globalThis has no index signature
  // oxlint-disable-next-line typescript/no-unsafe-call
  ;(globalThis.customCards as CustomCard[]).push({
    type: "batocera-card",
    name: "Batocera",
    description: "Now playing, controllers and power actions for a Batocera box",
    preview: true,
  })

  console.info(`%c BATOCERA-CARD %c ${__VERSION__}`, "background:#333;color:#fff", "")

  customElements.define("b2m-more-info", MoreInfoComponent)
  customElements.define("b2m-controller", ControllerComponent)
  registerFonts()
}
