/** @file Card's more info dialog. */

import { html, nothing, type TemplateResult } from "lit"
import { icons } from "../icons"
import { stopPropagation } from "../utils/cardUtils"
import type { CardState } from "../models/CardState"
import type {
  BatoceraButtonAction,
  HomeAssistant,
  ResolvedEntityIds,
  StatsEntities,
} from "../types"

/** Values and callbacks for the dialog. */
interface DialogProps {
  open: boolean
  name: string | undefined
  /** Device page path; its button is hidden when null. */
  devicePath: string | null
  cardState: CardState
  hass: HomeAssistant
  stats: StatsEntities
  resolved: ResolvedEntityIds
  onClosed(): void
  onNavigate(path: string): void
  onButtonPress(action: BatoceraButtonAction): void
  onShowEntity(entityId: string): void
}

/**
 * Renders the more info dialog.
 *
 * @param props Dialog values and callbacks.
 * @returns Dialog template.
 */
export const renderDialog = (props: DialogProps): TemplateResult => {
  const { devicePath, resolved } = props
  return html`
    <ha-dialog
      @opened=${stopPropagation}
      @after-show=${stopPropagation}
      @closed=${(event: Event): void => {
        stopPropagation(event)
        props.onClosed()
      }}
      .open=${props.open}
      header-title="${props.name ?? "Batocera"}"
    >
      ${
        devicePath
          ? html`
              <ha-icon-button
                slot="headerActionItems"
                label="Device"
                .path=${icons.mdiDevices}
                @click=${(): void => props.onNavigate(devicePath)}
              ></ha-icon-button>
            `
          : nothing
      }
      <b2m-more-info
        .cardState=${props.cardState}
        .hass=${props.hass}
        .stats=${props.stats}
        .buttons=${resolved.buttons}
        .history=${resolved.history}
        @button-press=${(event: CustomEvent<BatoceraButtonAction>): void => props.onButtonPress(event.detail)}
        @show-entity=${(event: CustomEvent<string>): void => props.onShowEntity(event.detail)}
      ></b2m-more-info>
    </ha-dialog>
  `
}
