# Batocera Card

Lovelace card for a [batocera2mqtt](https://github.com/) box: 16:9 cover art with status overlaid, and a
dialog holding controls, session detail and raw attributes.

## Install (HACS)

HACS → three-dot menu → Custom repositories → add this repo URL, type **Dashboard**. HACS registers the
Lovelace resource itself — don't add it a second time by hand.

## Configuration

```yaml
type: custom:batocera-card
name: Batocera
entities:
  state: sensor.batocera_state
  game: sensor.batocera_current_game
  system: sensor.batocera_current_system
  current_game_cover: image.batocera_current_game_cover
  current_platform_logo: image.batocera_selected_platform_logo
  selected_game_cover: image.batocera_selected_game_cover # optional; shown when idle with a game selected
  screensaver_image: image.batocera_screensaver_game_cover # optional; or image.batocera_screensaver_platform_logo
  controllers: sensor.batocera_controllers
  achievements: sensor.batocera_achievements
  game_start: sensor.batocera_last_game_start
  game_end: sensor.batocera_last_game_end
actions:
  - name: Stop game
    icon: close
    confirm: false
    service: button.press
    data: { entity_id: button.batocera_stop_game }
  - name: Reboot
    icon: restart
    service: button.press
    data: { entity_id: button.batocera_reboot }
  - name: Shut down
    icon: power
    danger: true
    service: button.press
    data: { entity_id: button.batocera_shutdown }
```

Only `entities.state` is required. Icons: `close`, `restart`, `power`, `gamepad`, `trophy`. Actions confirm by
default (tap arms, second tap fires, 3s timeout); `confirm: false` opts out.

## Development

```bash
npm install
npm run check    # tsc --noEmit
npm run build    # typecheck, then bundle to dist/
npm run dev      # unminified rebuild on save
```

Publish a GitHub release and the workflow attaches `dist/batocera-card.js` as an asset, which is where HACS
looks first.
