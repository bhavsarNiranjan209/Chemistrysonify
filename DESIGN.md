# Design system

## Locked direction, Stage 1

ChemistrySonify has its own identity, distinct from MathSonify. Use pure black and pure white modes with the T5 Teal + Lime palette. Teal is the main accent and action colour. Lime is a tiny highlight only. Use flat colours, typography-led hierarchy, thin rules, real content in rows and the precision of a printed lab notebook. Keep the interface minimal and easy to use. The interface chrome excludes gradients, glows, glassmorphism, decorative blobs, fake spectrum bars or music lines, bubbly cards and generic purple or teal shine.

The chemistry background is an irregular, very faint scattering with generous empty space. Use element symbols, formulas (H2O, CH4, NaCl), atomic numbers, a hexagon, and ball-and-stick motifs. Use it sparingly in the hero and open main surfaces, away from dense data tables. Avoid a three-mark composition, a grid or all-over decoration. Drift slowly using transforms and ease pointer response over 2.6 seconds, capped at three pixels per axis. Pause when the layer leaves the viewport or the tab is hidden. Reduced motion leaves the background completely still. The layer is decorative, ignores pointer input and takes up no layout space.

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

The Create visualizer offers a 2D schematic and an interactive 3D view. Geometry badges describe the source; text and atom inspection identify species in both themes. Each reaction side has its own species selector and focusable viewport. The viewer shares the dimension and selected subject in its URL. Reduced motion turns off inertia, camera following and automatic rotation.

### Structure viewer palette

The 2D and 3D viewers share element colours. In 3D a soft directional light gives each sphere depth while preserving contrast behind its symbol. The catalogue category selects a family and the period selects its shade. The four transition-metal rows step from blue-grey through pale blue and steel to slate. The f-block rows share rose or olive. These matte metal and ceramic tones are display conventions. They do not describe measured sample colours.

The reactive nonmetals retain softened Corey–Pauling–Koltun (CPK) colours. Selenium follows sulfur in a deeper shade. Halogens step from pale to deeper greens, with conventional red-brown bromine and violet iodine. Credit for the colour conventions goes to the [Jmol element colour reference](https://jmol.sourceforge.net/jscolors/) and the [RasMol CPK table](https://www.umass.edu/microbio/chime/pe_beta/pe/shared/cpk-rgb.htm). The Home exhibit and thumbnails share these sphere colours. The periodic table uses one category bar per family from the theme tokens.

The table expands `src/viz/palette.ts` against all 118 catalogue symbols. Each opaque fill uses whichever of black and white gives the higher sRGB relative-luminance contrast. The ratios apply on both pure black and pure white backgrounds. A thin neutral edge separates atoms from the page.

| Category              | Period | Symbols                                      | Fill    | Symbol ink | Contrast |
| --------------------- | -----: | -------------------------------------------- | ------- | ---------- | -------: |
| Actinide              |      7 | Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr  | #A5A668 | Black      |   8.25:1 |
| Alkali metal          |      2 | Li                                           | #D9B8ED | Black      |  12.03:1 |
| Alkali metal          |      3 | Na                                           | #C39ADE | Black      |   9.00:1 |
| Alkali metal          |      4 | K                                            | #AC7EC9 | Black      |   6.58:1 |
| Alkali metal          |      5 | Rb                                           | #9669B2 | Black      |   4.96:1 |
| Alkali metal          |      6 | Cs                                           | #80529B | White      |   5.84:1 |
| Alkali metal          |      7 | Fr                                           | #6E4189 | White      |   7.55:1 |
| Alkaline earth metal  |      2 | Be                                           | #F6CBA5 | Black      |  14.00:1 |
| Alkaline earth metal  |      3 | Mg                                           | #EFB282 | Black      |  11.36:1 |
| Alkaline earth metal  |      4 | Ca                                           | #EDA775 | Black      |  10.39:1 |
| Alkaline earth metal  |      5 | Sr                                           | #CE8552 | Black      |   7.10:1 |
| Alkaline earth metal  |      6 | Ba                                           | #B96D3D | Black      |   5.32:1 |
| Alkaline earth metal  |      7 | Ra                                           | #99542F | White      |   5.73:1 |
| Halogen               |      2 | F                                            | #B8E0AC | Black      |  14.30:1 |
| Halogen               |      3 | Cl                                           | #68B66A | Black      |   8.49:1 |
| Halogen               |      4 | Br                                           | #943D32 | White      |   7.06:1 |
| Halogen               |      5 | I                                            | #754691 | White      |   6.90:1 |
| Halogen               |      6 | At                                           | #397554 | White      |   5.46:1 |
| Halogen               |      7 | Ts                                           | #27593F | White      |   8.12:1 |
| Lanthanide            |      6 | La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu | #CE8F9E | Black      |   8.05:1 |
| Metalloid             |      2 | B                                            | #AFD8D3 | Black      |  13.59:1 |
| Metalloid             |      3 | Si                                           | #90BDB9 | Black      |  10.17:1 |
| Metalloid             |      4 | Ge As                                        | #70A6A2 | Black      |   7.67:1 |
| Metalloid             |      5 | Sb Te                                        | #548D89 | Black      |   5.55:1 |
| Metalloid             |      6 | Po                                           | #3D706D | White      |   5.62:1 |
| Noble gas             |      1 | He                                           | #E3E0FA | Black      |  16.31:1 |
| Noble gas             |      2 | Ne                                           | #D9D8F7 | Black      |  15.12:1 |
| Noble gas             |      3 | Ar                                           | #CFD1F2 | Black      |  14.06:1 |
| Noble gas             |      4 | Kr                                           | #C3C9EB | Black      |  12.87:1 |
| Noble gas             |      5 | Xe                                           | #B6C2E7 | Black      |  11.86:1 |
| Noble gas             |      6 | Rn                                           | #AABBE1 | Black      |  10.90:1 |
| Noble gas             |      7 | Og                                           | #9EB1DA | Black      |   9.76:1 |
| Nonmetal              |      1 | H                                            | #FFFFFF | Black      |  21.00:1 |
| Nonmetal              |      2 | C                                            | #41454B | White      |   9.64:1 |
| Nonmetal              |      2 | N                                            | #365BC0 | White      |   6.15:1 |
| Nonmetal              |      2 | O                                            | #C5373E | White      |   5.26:1 |
| Nonmetal              |      3 | P                                            | #E59049 | Black      |   8.42:1 |
| Nonmetal              |      3 | S                                            | #E6C955 | Black      |  12.85:1 |
| Nonmetal              |      4 | Se                                           | #BF983F | Black      |   7.78:1 |
| Post-transition metal |      3 | Al                                           | #CED3DB | Black      |  13.96:1 |
| Post-transition metal |      4 | Ga                                           | #B7BFC9 | Black      |  11.31:1 |
| Post-transition metal |      5 | In Sn                                        | #9CA6B2 | Black      |   8.51:1 |
| Post-transition metal |      6 | Tl Pb Bi                                     | #838D9B | Black      |   6.25:1 |
| Post-transition metal |      7 | Nh Fl Mc Lv                                  | #656F7E | White      |   5.09:1 |
| Transition metal      |      4 | Sc Ti V Cr Mn Fe Co Ni Cu Zn                 | #91AABC | Black      |   8.68:1 |
| Transition metal      |      5 | Y Zr Nb Mo Tc Ru Rh Pd Ag Cd                 | #8CB6D2 | Black      |   9.74:1 |
| Transition metal      |      6 | Hf Ta W Re Os Ir Pt Au Hg                    | #8193A6 | Black      |   6.66:1 |
| Transition metal      |      7 | Rf Db Sg Bh Hs Mt Ds Rg Cn                   | #617288 | White      |   4.92:1 |

IBM Plex Mono labels start on. The named legend and inspector remain available when labels are hidden. Parallel strokes show bond order. A pair of muted dots denotes each recorded lone pair. Dots occupy open space between projected bonds and do not represent orbital directions. Angle values come from the model even when the arc is foreshortened. Teal rings indicate selection and sound pulses.

Single atoms use one labelled sphere. In cells without reported bonds, sticks mark short site distances with no assigned bond order. The 3D vibration control pulses the whole drawing as an illustration. Reduced motion disables automatic rotation and vibration while preserving manual camera controls.

## Mobile Studio playback

At the 780px Studio stacking breakpoint, a fresh Play moves to the visualizer only when both the active structure and the spectrum are outside the usable viewport. The audio context starts inside the click. The primary Play button retains focus. Resume, Restart, automatic playback and track completion leave the scroll position alone. Reduced motion uses an instant jump.

A compact bottom transport shows the current selection, Play/Pause and Stop while the main transport is out of view. Its height and safe-area inset are reserved below the scrollable page. The measured header height and top safe area determine the visualizer's scroll margin.
