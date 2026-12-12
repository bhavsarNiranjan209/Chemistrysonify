# Design system

ChemistrySonify pairs open reading surfaces with a dark instrument display. Teal identifies actions and selected values. Violet marks keyboard focus. Monospace type distinguishes chemical symbols and musical readouts.

## Colour and contrast

The custom properties in `src/styles/base.css` define light and dark themes. Apply `data-theme` before paint, honour the device preference on first visit, and remember explicit choices. The figures below use WCAG sRGB relative luminance. Each ratio compares the token with the specified companion. Shadow values use compositing over the page before blur.

| Token    | Light     | Dark      | Companion | Light ratio | Dark ratio |
| -------- | --------- | --------- | --------- | ----------: | ---------: |
| bg       | #F5F8F7   | #0C141C   | ink       |       14.55 |      16.59 |
| panel    | #FFFFFF   | #131F29   | ink       |       15.54 |      14.96 |
| soft     | #EAF2EF   | #1C2C36   | ink       |       13.65 |      12.84 |
| ink      | #102824   | #ECF4F2   | bg        |       14.55 |      16.59 |
| muted    | #485E5A   | #A7BBBC   | bg        |        6.50 |       9.25 |
| accent   | #096953   | #83EBCB   | bg        |        6.22 |      12.99 |
| on       | #FFFFFF   | #0A2924   | accent    |        6.65 |      10.85 |
| violet   | #6844A4   | #C1AAF6   | bg        |        6.66 |       9.14 |
| line     | #CAD8D4   | #30414B   | bg        |        1.38 |       1.75 |
| control  | #748780   | #72888D   | bg        |        3.56 |       4.96 |
| plot     | #101D27   | #0D1923   | plot-ink  |       15.15 |      15.75 |
| plot-ink | #E7F4F0   | #E7F4F0   | plot      |       15.15 |      15.75 |
| mint     | #80EFD0   | #80EFD0   | plot      |       12.37 |      12.86 |
| lav      | #BCABF7   | #BCABF7   | plot      |        8.40 |       8.73 |
| error    | #9E342C   | #FFB0A9   | bg        |        6.59 |      10.63 |
| shadow   | #10282325 | #00000088 | bg        |        1.33 |       1.07 |

Use `line` for decorative separation and `control` for interactive boundaries. Over panel and soft, the control border reaches at least 3.34:1 in light and 3.84:1 in dark. On those two surfaces muted text reaches at least 6.10:1 and 7.16:1, and accent text reaches 5.84:1 and 10.06:1. The 3px violet focus outline, with a 3px offset, reaches 6.25:1 and 7.07:1. Use `on` over solid primary actions.

### Fixed artwork and component colours

| Colours                                       | Role                                                                                                                                   |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| #123B38                                       | Logo field. The mint icon has 8.88:1 contrast.                                                                                         |
| #2355504A, #779D9710                          | Exhibit glow and grid over plot.                                                                                                       |
| #455760, #576971                              | Decorative exhibit frame and technical badge edge.                                                                                     |
| #C8DBD9, #CADCDA, #C2D5D4                     | Exhibit status, badge and caption text. Even across overlapping grid lines and the strongest radial wash, these reach at least 8.12:1. |
| #102B2B, #2B213C, #302C1E, #17293C, #38625266 | Four molecule fields and shared radial wash. Names and formulas identify each specimen.                                                |
| #F2F7F5, #101B24B3, #74808B88                 | Formula-tag text, dark backing and decorative edge. Keep the backing between the text and artwork.                                     |
| #788883                                       | Select chevron. On the input surface it reaches 3.48:1 in light and 4.99:1 in dark.                                                    |
| #07101999                                     | Dialog backdrop.                                                                                                                       |
| transparent                                   | Inactive navigation underline and gradient edges.                                                                                      |

Library tiles use `--tile` for a data-dependent strip, a 9% surface tint and the centre of a hover/focus ripple. The discrete palette is #46AB98, #A38BDA, #D79655, #6392C6, #D27994, #70A7AC, #A3AA64, #BD84B2, #8098AE, #BC985C and #8E9C67. The numeric scale uses HSL hue 165–275°, saturation 48% and lightness 57%. #809098 marks unavailable numeric properties. Print the category or numeric value on the tile. The ripple peaks at 10% opacity. Across the discrete palette, missing-value colour and every integer hue, its minimum calculated text contrast exceeds 5.1:1 in light and 5.7:1 in dark.

## Type and layout

Use `"Avenir Next", "Segoe UI", system-ui, sans-serif` for prose and navigation. Use `ui-monospace, Consolas, monospace` for formulas, symbols, chips and instrument labels. These device fonts require no download.

| Use                         | Scale                                                                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hero headline               | Desktop clamp(3.5rem, 6.15vw, 6.2rem), line height .99, tracking −.071em. At ≤780px use 2.8–4rem, at ≤560px use 3.3–4.5rem.                                  |
| Page h1                     | 2.9–4.8rem, weight 660, line height 1.12.                                                                                                                    |
| Section h2                  | 1.65–2.45rem, weight 650. Reading sections use 1.8rem and panels use 1.5rem.                                                                                 |
| h3 and lead                 | Headings 1.05–1.3rem. Hero lead 1.08–1.42rem, line height 1.5.                                                                                               |
| Body                        | 1rem, line height 1.55. Reading measure up to 78ch.                                                                                                          |
| Controls and tables         | Buttons .94rem, form labels .88rem, table text .9rem.                                                                                                        |
| Technical and tile readouts | Technical labels .75–.86rem. Symbols 1.23rem, tile names/numbers .7rem and secondary compact labels .62rem. Provide full values in the list view and drawer. |

Use 4/8/12/16px for tight groups, 20/24/32px for panels or related controls, and 40–84px for major sections. Desktop width is capped at 1320px. Compact layouts have 18px gutters. At 780px studio columns stack, navigation collapses and the Library defaults to a list. At 560px the hero and exploration links stack. Permit scrolling inside wide chemistry tables.

Use 4–6px radii for badges, chips and tiles, 7–10px for inputs/buttons, 13–18px for cards/panels/dialogs, and circles for header icons. Normal panels use a 1px line. Modal elevation uses a 0 18px 60px shadow, an opaque panel surface and a backdrop.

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

Use one 550ms ease-out entrance for the hero or page header. Tiles have a one-time 240ms ease-out reveal with a brief column delay. The ripple transitions opacity over 160ms. Dialogs enter in 240ms ease-out and exit in 180ms ease-in. The explanation pipeline uses IntersectionObserver and a 280ms transform/opacity cue. Native View Transitions handle supported navigations and Library switches.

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

Type badges pair a distinct glyph with the type code and label: ⇌ T1 Reaction, ƒ T2 Law / Formula, Δ T3 Kinetics and Energy, ⇄ T4 Equilibrium and Acid–Base, ± T5 Electrochemistry, λ T6 Spectrum, ⬡ T7 Molecule, ↗ T8 Periodic and Trends. All use accent text on the soft surface. Read-only rows explain their status in text. Chrome measured the rendered badge text against its background at 5.84:1 in light and 10.06:1 in dark.

The Create visualizer offers a 2D schematic and an interactive 3D view. Geometry badges describe the source; text and atom inspection identify species in both themes. Each reaction side has its own species selector and focusable viewport. The viewer shares style and view in its URL. Reduced motion turns off inertia, orbital animation, camera following and automatic rotation.

## Mobile Studio playback

At the 780px Studio stacking breakpoint, a fresh Play moves to the visualizer only when both the active structure and the spectrum are outside the usable viewport. The audio context starts inside the click. The primary Play button retains focus. Resume, Restart, automatic playback and track completion leave the scroll position alone. Reduced motion uses an instant jump.

A compact bottom transport shows the current selection, Play/Pause and Stop while the main transport is out of view. Its height and safe-area inset are reserved below the scrollable page. The measured header height and top safe area determine the visualizer's scroll margin.
