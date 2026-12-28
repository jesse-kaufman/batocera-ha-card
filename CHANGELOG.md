# ChangeLog

This file lists notable changes for each release. It excludes conventional commit prefixes such as
`style:`, `test:`, `docs:`, and `chore:` in order to focus on the most important changes. To view
all changes, see the release notes or click the "View all changes..." link after a release.

A release with no changes listed here means all changes for that release were one of the above
prefixes.

## [2026.12.1](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.12.0...2026.12.1) - _28 December 2026_

_[View all changes in 2026.12.1 »](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.12.0...2026.12.1)_

## [v2026.12.0](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.5...v2026.12.0) - _28 December 2026_

### Improvements

- set max width on images
- break up batocera-card.ts into more manageable chunks
- break up logic into smaller pieces

_[View all changes in v2026.12.0 »](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.5...v2026.12.0)_

## [v2026.11.5](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.4...v2026.11.5) - _29 November 2026_

_[View all changes in v2026.11.5 »](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.4...v2026.11.5)_

## [v2026.11.4](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.3...v2026.11.4) - _29 November 2026_

### Improvements

- move d-pad button to bottom right
- move d-pad button down and make it an indicator for controller visibility state
- remove close button from controller drawer
- adjust controller area to resemble drawer instead of separate area
- remove controller drawer heading
- rename `.controller-pad` to `.controller-drawer`
- use `&lt;ha-control-button&gt;` instead of `&lt;button&gt;` for controller
- adjust colors on controller drawer hide/reveal button

_[View all changes in v2026.11.4 »](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.3...v2026.11.4)_

## [v2026.11.3](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.2...v2026.11.3) - _29 November 2026_

### New features

- add ability to send controller input events from card

_[View all changes in v2026.11.3 »](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.2...v2026.11.3)_

## [v2026.11.2](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.1...v2026.11.2) - _29 November 2026_

-

**deps-dev:** bump the npm\_and\_yarn group across 1 directory with 2 updates

### New features

- add load average to performance tab
- add GUI config for background color
- add game count to platform/collection screen
- show platform name and default logo if platform logo is missing

### Improvements

- display memory in GB where logical
- add link to device page in more info title bar
- make state pill in more info header indigo for sleeping/screensaver
- make collections and platforms without logo sit lower for better optical alignment
- improve optical vertical alignment of collection screens
- adjust sizing of game count text
- remove background from platform logo
- adjust logo size on screen for 2:1 aspect ratio

### Bug fixes

- ensure game cover vertical alignment is lower-than-center for better optical alignment
- fix deprecation warnings

_[View all changes in v2026.11.2 »](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.1...v2026.11.2)_

## [v2026.11.1](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.0...v2026.11.1) - _28 November 2026_

_[View all changes in v2026.11.1 »](https://github.com/jesse-kaufman/batocera-ha-card/compare/v2026.11.0...v2026.11.1)_

## v2026.11.0 - _28 November 2026_

### New features

- add support for selected game/system during screensaver image entities
- add UI-based configuration
- use "Press Start 2P" font for text
- add support for custom collections
- add confirmation to action buttons to prevent accidental presses
- open entity's more info dialog when sensor data is clicked in custom more info dialog
- add ability to switch between 4/3 and 16/9 aspect ratios
- show CPU percent on main card
- add modern theme and dropdown in gui for theme selection

### Improvements

- move OFF\_STATES to config
- move CSS to external file
- move CONFIRM\_MS to config file
- rework layout using HA variables to match the defaults
- remove "All attributes" section
- swap title and subtitle to match standard HA dialog
- break up css into separate files for better encapsulation
- improve typing and use main sensor attributes instead of individual sensors for now
- use Home Assistant CSS variables over custom CSS
- use initial caps for mode throughout
- add contrast between logo and blurred image background
- adjust scrim background to be darker for better contrast
- flesh out top card layout and basic state display styles
- rework more info dialog to use &lt;ha-dialog&gt;
- flesh out top row badge functionality
- rename \*Dialog functions to \*MoreInfo and remove unused pre-ha-dialog code
- start moving business logic from batocera2mqtt-card.ts to utils
- rework frontend using built-in HA elements and simplify action config
- move runAction business logic to cardUtils
- improve typing of sensor methods to differentiate between system state sensor and other sensors
- rename normalizeState to normalizeSystemState
- move state storage to classes to simplify main file
- improve encapsulation in state models vs utils
- use MoreInfoComponent for dialog content
- move css.d.ts back to root and update to cover all import paths
- make margin above details smaller
- load dialog.css in main card
- load all icons into single object for simpler import and more legible code
- remove unneeded footer buttons
- improve legibility of information in scrim
- rework structure of card markup
- move elapsed time to state badge when playing
- consolidate styles
- use background image for better positioning of card picture
- remove rules that don't apply to codebase
- make private methods private in runtime as well as type
- rework card to have more of a retro TV style
- improve subtitle information accuracy
- improve wording for no game playing
- use constants for no game selected/playing
- update card state dynamically
- reduce line height on title
- flesh out connected controller indicators
- remove game system icon
- rename `image` configuration to `current\_game\_cover`
- rename system\_logo to current\_system\_logo
- refine logic for card's visual state
- make clear separation between host OS/Batocera (system) and gaming systems (platform)
- fix linting warnings about missing `override` modifier
- simplify calculation in formatDuration
- add new sensors to more info component
- rework to require only `entity:` and allow for individual overrides
- show notification if an error occurs when running an action
- use `&lt;ha-alert&gt;` instead of custom error display
- show notification if error occurs when running action
- hide action buttons in more info when batocera machine is off
- hide action buttons in more info dialog when not useful
- make screen black and white when state is off
- use game cover or platform logo for off state (will be Batocera2Mqtt's default)
- adjust screen appearance for sleep state and change LED based on power state
- improve look of screen when displaying game covers and platform logos
- resize "insert coin" text based on screen size
- truncate titles with ellipsis
- hide "Platform" text when collection is selected
- adjust opacity of background grid
- add title to screen when viewing collections
- reduce opacity of blur on collection background
- move background image up on collection view
- adjust vertical alignment of images on screen
- use translate to position background image on collections view
- tone color styles on collection title
- rework collection view title and background layout
- use platform name for subtitle when browsing games and remove "Platform" subtitle when browsing
  platforms
- show "Custom Collection" subtitle when browsing custom collections
- add simulated cover burn-in and use "insert coin" text for state when off
- adjust brightness of state when off
- rework more info dialog to contain more information and use tabbed layout
- improve organization of more info component and use stock HA components for detail sections
- line up summary on system info tab with edge of collapsible sections
- show connected controller account when count is 0
- colorize reboot button and invert colors for confirmation state
- adjust confirmation button state content
- add additional pattern for quit button entity ID
- make quit button shades of blue
- reduce line height and adjust wrapping on narrow screens
- reorganize information on game tab and adjust sizing/spacing for better visual hierarchy
- add scan lines to dialog header image and reduce blur
- add background to cover image for default logo and add drop shadow back
- use game backdrop entity for dialog header image
- adjust brightness of header image
- keep custom more info dialog open under real entity more info dialogs
- show game info for game showing in screensaver to match header and card state
- show number of players as icon plus number in rating row
- remove platform from detail grid
- improve playing screen state and add support for screenshot while playing
- make bezel and screen border proportional to card width
- scale text with card width
- reduce empty space on tabs in more info dialog
- increase icon size on buttons in more info dialog
- swap label and value on play count/play time/last played in game info tab
- fix temperature gauges being fully-pegged all the time when HA is using °F
- open performance tab in more info when clicking on CPU bar graph on card
- improve display of connected controllers on system tab
- adjust padding on elements so hover highlight aligns with content
- use current game cover in more info dialog instead of screenshot
- improve organization of CSS files and content
- reduce inner bevel border radius and remove border radius on image when using modern theme
- open connected controllers more info panel when clicking count in dialog header
- add duration to header and adjust spacing/layout for header text
- reduce padding on header content area
- move hero text up in relation to cover image
- organize hero styles with nesting
- rename Fact to LabelledValue and ShownFact to KnownLabelledValue for clarity
- break up CSS into smaller logical units
- rename from batocera2mqtt-card to batocera-card
- use larger icon for game player count and make icon stack tighter

### Bug fixes

- add cache buster to image URL
- use initial caps for state
- improve typing of `callbackTimer`
- replace placeholder text with subtitle information
- use correct value for lastEnd
- use correct value for selected game
- prevent broken images in card
- remove duplicate row in more info component
- correct start time check and duration sent to formatDuration()
- use start.getTime() instead of start.getMilliseconds() in formatElapsedTime()
- return silently if `hass` object is null
- prevent long delay before more info dialog appears
- match sensors based on class/type instead of ID to ensure temp and drive space show
- adjust positioning to prevent vertical shift when tab content differs
- prevent closing more info from closing card editor when dialogs are nested
- prevent padding on more info from being incorrect when opening within a card edit dialog
