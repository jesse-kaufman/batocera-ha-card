# Batocera Card

Lovelace card for a [batocera2mqtt](https://github.com/) box: 16:9 cover art with status overlaid, and a
dialog holding controls, session detail and raw attributes.

## Install (HACS)

HACS → three-dot menu → Custom repositories → add this repo URL, type **Dashboard**. HACS registers the
Lovelace resource itself — don't add it a second time by hand.

## Configuration

With Batocera2MQTT, only the main sensor is needed. Images, system stats, and the quit/shutdown/reboot buttons
are found on the same device:

```yaml
type: custom:batocera-card
entity: sensor.batocera
```

Everything else is optional. `entities:` and `buttons:` override what the card would otherwise use, so the
card also works with other integrations, or with Batocera2MQTT entities that have been renamed:

```yaml
type: custom:batocera-card
name: Batocera
entity: sensor.batocera
theme: modern # "retro" (default) or "modern": HA's card background and thin bezels
aspect_ratio: "4:3" # screen shape: "4:3" or "16:9"; defaults to 16:9 for modern, 4:3 for retro
entities:
  # Basics: read from the entity's state instead of the main sensor's attributes
  current_game: sensor.my_current_game
  selected_game: sensor.my_selected_game
  platform: sensor.my_platform
  controller_count: sensor.my_controller_count # lights P1-Pn when controller details aren't available
  # Images
  current_game_cover: image.my_current_game_cover
  current_platform_logo: image.my_platform_logo
  selected_game_cover: image.my_selected_game_cover # shown when idle with a game selected
  screensaver_image: image.my_screensaver_image
  # System stats (more info dialog)
  cpu_load: sensor.my_cpu_load
  memory_used: sensor.my_memory_used
  data_free_space: sensor.my_data_free_space
  temperature: sensor.my_temperature
buttons: # button.* entities are pressed; script.* entities are run
  quit: button.my_quit_game
  shutdown: script.my_shutdown
  reboot: button.my_reboot
```

Batocera2MQTT entities are matched by entity ID suffix (`*_cpu_load`, `*_quit`, …), so automatic lookup only
works while they keep the IDs Batocera2MQTT gives them. Buttons that can't be found are hidden. Host details,
settings changes, and the footer's version and uptime come from the main sensor's attributes.

## Development

```bash
npm install
npm run check    # tsc --noEmit
npm run build    # typecheck, then bundle to dist/
npm run dev      # unminified rebuild on save
```

Publish a GitHub release and the workflow attaches `dist/batocera-card.js` as an asset, which is where HACS
looks first.
