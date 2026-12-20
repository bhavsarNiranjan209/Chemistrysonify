# Sonification mapping

ChemistrySonify uses reported chemical properties to compose a score. Element and composition modes use **Artistic** musical mappings. Spectrum mode plays **Physics-based** octave transpositions of calculated electromagnetic frequencies. The model equations and audible transformation appear below.

## Pitch and timbre

1. **Artistic · scale.** Enumerate MIDI pitches in the chosen range, keeping the notes of the selected scale relative to the root pitch class. Full spans MIDI 36–96 (65.4–2093.0 Hz), Low spans 36–72 and High spans 60–96. Chromatic uses all semitones. Major uses offsets 0, 2, 4, 5, 7, 9, 11. Minor uses 0, 2, 3, 5, 7, 8, 10. Pentatonic uses 0, 2, 4, 7, 9. Quantization can assign different elements the same note.
2. **Artistic · register.** Let p = (period − 1) / 6 and g = (group − 1) / 17. Along La–Lu and Ac–Lr, use the zero-based position in the 15-element series divided by 14 for g. For N eligible pitches, choose index round((0.62p + 0.38g) × (N − 1)). Period controls the broad ascent and group provides horizontal movement.
3. **Artistic · tuning.** Use 12-tone equal temperament with A4 at 440 Hz. The oscillator frequency is 440 × 2^((MIDI − 69) / 12). Clamp any additional scale-degree offsets to the ends of the palette.
4. **Artistic · brightness.** The low-pass cutoff in hertz is 550 + 850 × clamp(Pauling electronegativity, 0, 4). An unknown value selects a neutral 2000 Hz filter. Higher values admit more upper partials on harmonically rich instruments.

## Modes

| Mode     | Interpretation                                                                                                                                                                                                                                                                                                                                                                                          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chord    | **Artistic.** Play one concurrent voice per distinct element. Weight gain by the square root of its atom count.                                                                                                                                                                                                                                                                                         |
| Walk     | **Artistic.** Read element counts in input order, with one short note per counted atom. At more than 128 atoms, sample 128 evenly spaced positions including the first and last. Each note's explanation gives its original ordinal.                                                                                                                                                                    |
| Element  | **Artistic.** For each distinct element, play its mapped note, a note 1 + ((atomic number − 1) modulo 4) scale steps higher, then the first note again.                                                                                                                                                                                                                                                 |
| Shells   | **Physics-based input.** Read the shell populations derived from the catalogued electron configuration. **Artistic output.** Play an element's occupied shells together. Shell index starts at zero and offsets pitch by index − floor((shell count − 1) / 2) scale steps. Weight each voice by the square root of its population. Move sequentially between elements. Skip unavailable configurations. |
| Trend    | **Artistic.** In increasing atomic number, play the selected period or group using available values of electronegativity, radius or first ionization energy. Scale the subset minimum and maximum linearly to the first and last eligible pitch. Equal values use the middle eligible pitch. Skip unknown values.                                                                                       |
| Reaction | **Artistic.** Split the duration between reactants and products. Open two scale degrees above the mapped pitches and resolve to the element pitches. Each side weights elements by the square root of its aggregate atom counts, including equation coefficients.                                                                                                                                       |

## Orbital inspection

**Artistic mapping.** Activating a shell, subshell or electron previews its existing Shells voice for 0.55 seconds on a separate audio bus. The pitch uses the default pentatonic range and the selected shell index. The population controls the voice weight. The viewer and Studio Shells mode include the qualified heavy-element records described in DATA_SOURCES.md. A single element without a supplied soundtrack exports the shell chord. Studio exports its current score. Playback drives an illustrative pulse from the audio analyser and exported frames sample the offline mix.

## Special Chemistry previews

**Artistic.** Library cards play one three-second preview with the Bell instrument and the default C pentatonic palette. A neutral element uses Element mode, a compound uses Chord mode and an equation uses Reaction mode. The selected CID determines the structure. Only composition enters the score, so two isomers can sound alike. A monomer or enzyme substrate represents its own composition. The sound is a musical interpretation.

## Rendering and exports

**Artistic.** Speed divides the requested duration. Concurrent voice weights share 70% total amplitude, with weights below one retaining attenuation. Sine, Triangle, Sawtooth and Square use native oscillators. Piano combines four harmonic or slightly stretched partials with a fast attack and decay. Pluck blends a triangle fundamental, a sine harmonic and a fixed-seed filtered noise transient. Bell combines four partly inharmonic sine partials. Pad layers gently detuned triangles and sines with a slower envelope. A compressor and bounded waveshaper limit transient peaks.

Playback, visualization and export share the event list. The same settings reproduce note identities, times, relative gains and filter cutoffs. Browser implementations may differ slightly at the sample level. WAV renders the same voices offline into mono, 44.1 kHz, signed 16-bit PCM. MIDI uses format 0, 480 ticks per quarter, 120 BPM, velocity, volume and an approximate General MIDI program for each timbre. MIDI playback depends on the receiving synthesizer. Both formats export one pass, including when loop playback is selected. [Web Audio specification](https://www.w3.org/TR/webaudio-1.0/) · [Standard MIDI Files specification](https://midi.org/standard-midi-files-specification)

## Scientist item mappings and computed models

The manuscript supplies T1 reaction, T7 formula and T8 trend rows. A ready item shares its input and playback mode wherever it occurs. The studio checks formulas, atom and charge balance, and the availability of trend properties.

The Create model selector displays each equation, its axes, the model parameters and a reference. Boyle and Charles use dimensionless reference ratios. The ideal gas varies amount and temperature. Arrhenius, decay and Maxwell–Boltzmann use reduced variables. Acid–base models use a buffer activity ratio or the positive charge-balance root for an ideal monoprotic titration. Equilibrium binding uses a single independent site. The Nernst, ideal lattice and cell curves report voltage relative to the reference documented in each model. Hydrogen energy levels use the reduced-mass Rydberg constant.

Curve heights are mapped artistically across two octaves. Dalton uses oxygen mass ratios multiplied by a common reference pitch within each series. The Balmer, Moseley and Planck models divide all frequencies in a series by the same power of two. WAV and playback retain the calculated frequencies. MIDI uses nearest semitones. Plot domains, sampling density, tempo and instrument are artistic choices.

The 3D view receives the same note events as the transport. Aggregated element notes highlight matching atoms; shell voices highlight the matching element, and reaction chords highlight the active side. Follow note moves the camera only when explicitly enabled. Reduced motion uses a fixed highlight and camera.
