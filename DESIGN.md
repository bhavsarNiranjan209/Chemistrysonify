# Design system

## Locked direction, Stage 1

ChemistrySonify has its own identity, distinct from MathSonify. Use pure black and pure white modes with the T5 Teal + Lime palette. Teal is the main accent and action colour. Lime is a tiny highlight only. Use flat colours, typography-led hierarchy, thin rules, real content in rows and the precision of a printed lab notebook. Keep the interface minimal and easy to use. The interface chrome excludes gradients, glows, glassmorphism, decorative blobs, fake spectrum bars or music lines, bubbly cards and generic purple or teal shine.

The chemistry background is an irregular, very faint scattering with generous empty space. Use element symbols, formulas (H2O, CH4, NaCl), atomic numbers, a hexagon, electron-shell rings and bond lines or dots. Use it sparingly in the hero and open main surfaces, away from dense data tables. Avoid a three-mark composition, a grid or all-over decoration. Drift slowly using transforms and ease pointer response over 2.6 seconds, capped at three pixels per axis. Pause when the layer leaves the viewport or the tab is hidden. Reduced motion leaves the background completely still. The layer is decorative, ignores pointer input and takes up no layout space.

## Colour and contrast

Apply the saved theme before paint. First visits use black mode. The shared tokens live in `src/styles/base.css`. Ratios use WCAG relative luminance and cover the base, panel and soft surfaces in each theme.

| Role                | Black mode | White mode | Minimum contrast, black / white |
| ------------------- | ---------- | ---------- | ------------------------------- |
| Base                | #000000    | #FFFFFF    |                                 |
| Panel               | #0A0A0A    | #FFFFFF    |                                 |
| Soft surface        | #171717    | #F4F4F4    |                                 |
| Text                | #FAFAFA    | #0A0A0A    | 17.18 / 18.00                   |
| Muted text          | #A3A3A3    | #5C5C5C    | 7.11 / 6.08                     |
| Teal text and focus | #46D9C2    | #00695E    | 10.21 / 6.00                    |
| Lime highlight      | #BEDB60    | #486300    | 11.52 / 6.24                    |
| Control edge        | #767676    | #8A8A8A    | 3.95 / 3.14                     |
| Text on solid teal  | #000000    | #FFFFFF    | 11.96 / 6.60                    |

Use a 3px offset teal focus outline. Decorative rules can be quieter than interactive boundaries. Use the existing data palette and text labels to distinguish element properties. Actual molecule illustrations and audio plots retain their scientific and playback encodings.

## Type and layout

Use Archivo for headings, Inter for prose and UI, and IBM Plex Mono for formulas, element data and technical labels. Self-host the official Google Fonts Latin WOFF2 files with `font-display: swap` and preload only the variable Archivo and Inter files used for above-the-fold text. The SIL Open Font License notices are included in credits. [Archivo](https://fonts.google.com/specimen/Archivo) / [Inter](https://fonts.google.com/specimen/Inter) / [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono)

Use 1rem body copy at 1.55 line height, 0.94rem buttons and 0.88rem form labels. Use 1.15rem for shared h3 headings, 1.65 to 2.45rem for shared h2 headings and 2.9 to 4.8rem for page h1 headings. The Home hero expands from 3.5rem to 6.2rem on desktop and uses its existing narrow-screen scale. Keep existing responsive layouts and touch targets. Use 1px rules and small 3px corners for shared controls, rows, cards and badges.

## Components and access

| Component                             | Interaction and accessible representation                                                                                                                                          |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header and footer                     | Link the brand to Home. Mark the current navigation link with aria-current. Name theme and menu controls and expose menu expansion. Keep the skip link first.                      |
| Buttons, links and segmented controls | Use native actions and navigation links. Filled teal primary actions use on-accent text. Segments expose aria-pressed and a visible selected outline.                              |
| Chips and filters                     | Name removal actions with the element name or symbol. Retain visible labels for searches and selects.                                                                              |
| Cards                                 | Give featured molecules a visible name, formula and Hear it link. Place artwork beneath its caption and overlays.                                                                  |
| Element tiles                         | Expose number, symbol, name and property in the accessible name. Use roving focus and arrow keys across occupied positions. Supply a full-text table view.                         |
| Drawer and dialog                     | Use native modal focus containment. Tab reaches the close button and each action. Escape dismisses the dialog. Return focus to its opener.                                         |
| Sliders and checkboxes                | Supply names and readable values/units. Keep native keyboard handling. Main controls have at least 44px height and hero CTAs 48px. Dense chips and picker buttons use 36px height. |
| Tables, diagrams and audio            | Use headings and captions. Give visual outputs text equivalents, note-to-element explanations and playback status. Display “Not available” for unknown measurements.               |

**Do** show “Playing oxygen” alongside an active highlight. **Avoid** using a flash as the only way to identify a note. **Do** give a clipped tile its full accessible name and property. **Avoid** conveying a category solely through tint. **Do** retain visible keyboard focus after a drawer closes.

## Motion

Use one 550ms ease-out entrance for the hero or page header. Tiles have a one-time 240ms ease-out reveal with a brief column delay. Dialogs enter in 240ms ease-out and exit in 180ms ease-in. The explanation pipeline uses IntersectionObserver and a 280ms transform/opacity cue. Native View Transitions handle supported navigations and Library switches.

Animate opacity and transform. Keep layout stable. Treat the spectrum, active notes and roll as data readouts. Reduced motion disables CSS animations, transitions and the pipeline movement. The studio also checks the motion preference before drawing decorative particles.

## Tailwind v4 component conventions

The component CSS below remains shared with the migrated pages. Use semantic utilities for layout within new components. Their values come from src/styles/utilities.css and the two data-theme palettes. The project imports Tailwind utilities without Preflight so native form controls and the existing type scale keep their measured behaviour.

| Component                      | Shared class or utility composition                                                                                    |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Header, footer and skip link   | bar, brand, foot, skip and icon-btn retain focus, current-page and mobile rules                                        |
| Buttons and segmented controls | btn, primary and seg; use flex flex-wrap gap-2 for an action group                                                     |
| Chips and filters              | chips, filters and check; pair a visible label with its input                                                          |
| Cards and panels               | panel stack or rounded-panel border border-line bg-panel p-6 for a new static panel                                    |
| Tiles and directories          | tile keeps its property label and roving focus; directory uses font-mono text-muted for identifiers                    |
| Drawers and dialogs            | drawer and close retain focus return and native dialog handling                                                        |
| Sliders                        | Native range controls, check labels and adjacent labelled outputs; the 3D viewer uses these for rotation and elevation |
| Tables and chemistry readouts  | scroll and the shared table rules; use font-mono text-accent for a musical note and frequency                          |
| Reading pages                  | reading, page-head and mt-8; keep prose width readable and use direct links to sources                                 |

Use dark: only for an actual palette-specific exception. Use motion-safe: and motion-reduce: for new transitions and preserve the shared focus-visible outline. Run Prettier to sort utility classes.

## Scientist directory and model controls

Scientists cards use three, two and one column at the 1050px and 560px breakpoints. The table holds manuscript order when filters change. It becomes a scrollable list at 560px. Each field pairs a glyph and name with its accent. Element chips use the Library category palette. Reveal and layout changes animate transform and opacity only when motion is enabled.

| Field token            | Mark | Light   | Contrast on panel | Dark    | Contrast on panel |
| ---------------------- | ---- | ------- | ----------------: | ------- | ----------------: |
| `--field-physical`     | ∿    | #106953 |            6.63:1 | #83ebcb |           11.72:1 |
| `--field-organic`      | ⬡    | #6b4498 |            7.23:1 | #cbb0fa |            8.86:1 |
| `--field-inorganic`    | ◇    | #375b99 |            6.73:1 | #a8c6ff |            9.71:1 |
| `--field-biochemistry` | ✳    | #496627 |            6.54:1 | #bcdf91 |           11.23:1 |
| `--field-analytical`   | ⌖    | #865413 |            6.38:1 | #f5cc89 |           11.05:1 |
| `--field-materials`    | ▧    | #95405a |            6.65:1 | #f6afc4 |            9.44:1 |

Type badges pair a distinct glyph with the type code and label: ⇌ T1 Reaction, ƒ T2 Law / Formula, Δ T3 Kinetics and Energy, ⇄ T4 Equilibrium and Acid–Base, ± T5 Electrochemistry, λ T6 Spectrum, ⬡ T7 Molecule, ↗ T8 Periodic and Trends. All use accent text on the soft surface. Read-only rows explain their status in text.

The Create visualizer offers a 2D schematic and an interactive 3D view. Geometry badges describe the source; text and atom inspection identify species in both themes. Each reaction side has its own species selector and focusable viewport. The viewer shares style and view in its URL. Reduced motion turns off inertia, orbital animation, camera following and automatic rotation.

## Mobile Studio playback

At the 780px Studio stacking breakpoint, a fresh Play moves to the visualizer only when both the active structure and the spectrum are outside the usable viewport. The audio context starts inside the click. The primary Play button retains focus. Resume, Restart, automatic playback and track completion leave the scroll position alone. Reduced motion uses an instant jump.

A compact bottom transport shows the current selection, Play/Pause and Stop while the main transport is out of view. Its height and safe-area inset are reserved below the scrollable page. The measured header height and top safe area determine the visualizer's scroll margin.
