# Batocera Card

Lovelace card for displaying Batocera status including current game playing, cover art, screenshots,
game details and more.

## Install (Marketplace)

1. Settings → Marketplace → three-dot menu → Custom repositories → add
   `https://github.com/jesse-kaufman/Batocera2Mqtt`.
2. Search for "Batocera Card" in Marketplace and click on it in the results.
3. Click the "Install" button to install the latest version.

## Configuration

With Batocera2MQTT, only the main sensor is needed. Images, system stats, and the
quit/shutdown/reboot buttons are found on the same device:

```yaml
type: custom:batocera-card
entity: sensor.batocera
```

Everything else is optional. `entities:` and `buttons:` override what the card would otherwise use,
so the card also works with other integrations, or with Batocera2MQTT entities that have been
renamed:

```yaml
type: custom:batocera-card
name: Batocera
entity: sensor.batocera
theme: retro # "retro" (default) or "modern": HA's card background and thin bezels
aspect_ratio: "4:3" # screen shape: "4:3" or "16:9"; defaults to 16:9 for modern, 4:3 for retro
grid_color: red # grid background: an HA color name or CSS color; defaults to purple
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
  load_average: sensor.my_load_average
  memory_used: sensor.my_memory_used
  data_free_space: sensor.my_data_free_space
  temperature: sensor.my_temperature
buttons: # button.* entities are pressed; script.* entities are run
  quit: button.my_quit_game
  shutdown: script.my_shutdown
  reboot: button.my_reboot
```

Batocera2MQTT entities are matched by entity ID suffix (`*_cpu_load`, `*_quit`, …), so automatic
lookup only works while they keep the IDs Batocera2MQTT gives them. Buttons that can't be found are
hidden. Host details, settings changes, and the footer's version and uptime come from the main
sensor's attributes.

## Screenshots

| screenshot                                                                                                       | description                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| <img src="docs/images/select-platform.jpg" alt="Select platform" style="max-width:200px" />                      | Select platform screen. Shows logo of currently-selected platform when platform is selected and collection name when browsing collections. |
| <img src="docs/images/select-game.jpg" alt="Select game" style="max-width:200px" />                              | Select game screen.                                                                                                                        |
| <img src="docs/images/state-playing.jpg" alt="Playing state" style="max-width:200px" />                          | Playing state.                                                                                                                             |
| <img src="docs/images/state-off.jpg" alt="Off state" style="max-width:200px" />                                  | Off state.                                                                                                                                 |
| <img src="docs/images/gui-configuration.jpg" alt="GUI configuration" style="max-width:200px" />                  | GUI configuration.                                                                                                                         |
| <img src="docs/images/more-info-tab-activity.jpg" alt="More info: Activity tab" style="max-width:200px" />       | More info: activity tab.                                                                                                                   |
| <img src="docs/images/more-info-tab-game.jpg" alt="More info: Game tab" style="max-width:200px" />               | More info: game tab                                                                                                                        |
| <img src="docs/images/more-info-tab-performance.jpg" alt="More info: Performance tab" style="max-width:200px" /> | More info: performance tab                                                                                                                 |
| <img src="docs/images/more-info-tab-system.jpg" alt="More info: System tab" style="max-width:200px" />           | More info: system tab                                                                                                                      |

## Development

```bash
npm install
npm run check    # tsc --noEmit
npm run build    # typecheck, then bundle to dist/
npm run dev      # unminified rebuild on save
```

Publish a GitHub release and the workflow attaches `dist/batocera-card.js` as an asset, which is
where HACS looks first.
