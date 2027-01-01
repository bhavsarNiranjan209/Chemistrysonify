export const description = 'How do molecules, elements and reactions become music?'
interface Topic {
  id: string
  heading: string
  links: [string, string][]
  items: { question: string; answer: string }[]
}
export const groups: Topic[] = [
  {
    id: 'molecules',
    heading: 'Molecules',
    links: [
      ['How it works', 'how-it-works/'],
      ['Molecules', 'molecules/'],
    ],
    items: [
      {
        question: 'What does a molecule sound like?',
        answer:
          'In Chord mode each element gets a voice. The sound is an artistic interpretation of the formula. It does not come from the molecule itself.',
      },
      {
        question: 'What is chemistry sonification?',
        answer:
          'It means turning chemical data into sound. For example, position in the periodic table helps set pitch.',
      },
      {
        question: 'What does water (H₂O) sound like?',
        answer:
          'Hydrogen and oxygen play together. The two hydrogen atoms give the hydrogen voice more weight.',
      },
      {
        question: 'How do I turn a formula into music?',
        answer:
          'Enter a formula in Create and press Play. Change the instrument to hear the same notes with a different tone.',
      },
      {
        question: 'Can I hear molecules online for free without signing up?',
        answer: 'Yes. Open Create in your browser and play a formula without an account.',
      },
    ],
  },
  {
    id: 'elements',
    heading: 'Elements',
    links: [
      ['Periodic Table', 'library/'],
      ['Elements', 'elements/'],
    ],
    items: [
      {
        question: 'Can I hear the periodic table?',
        answer:
          'Yes. In the Periodic Table, choose a series and a property to hear how values change across elements.',
      },
      {
        question: 'Does each element have a unique sound?',
        answer:
          'Sounds can overlap. In Element mode the atomic number shapes a three-note pattern.',
      },
      {
        question: 'What does oxygen sound like?',
        answer:
          'Try O for a single oxygen atom. Compare it with O₂ in Chord mode, where both atoms share one voice.',
      },
      {
        question: 'How can I hear carbon?',
        answer:
          'Open C and press Play. Switch to Shells to hear the occupied electron shells together.',
      },
      {
        question: 'What does gold sound like?',
        answer: 'Compare Au with C using the same instrument. Listen for the difference in pitch.',
      },
    ],
  },
  {
    id: 'orbitals',
    heading: 'Orbitals and reactions',
    links: [
      ['Scientists', 'scientists/'],
      ['Reactions', 'reactions/'],
    ],
    items: [
      {
        question: 'Can I hear an orbital?',
        answer:
          'Select an electron in the orbital view to hear its shell. The pitch is a musical choice. It does not measure the electron’s frequency.',
      },
      {
        question: 'What does a chemical reaction sound like?',
        answer: 'Reaction mode plays the reactants first and the products second as two chords.',
      },
      {
        question: 'Can I hear a molecule linked to a scientist?',
        answer:
          'Open a profile in Scientists. Choose a molecule with a Play link to open it in Create.',
      },
    ],
  },
  {
    id: 'exports',
    heading: 'Export & share',
    links: [['Create', 'create/']],
    items: [
      {
        question: 'How do I download a molecule sound?',
        answer: 'Choose WAV in Create. WAV saves the audio. MIDI saves notes for a music app.',
      },
      {
        question: 'Can I download a molecule video?',
        answer:
          'Yes. Choose Video, set the orientation and create the video. Check the preview before saving.',
      },
      {
        question: 'How do I share a molecule sound?',
        answer:
          'Share sends a link to the score. For an audio file, download the WAV and send it separately.',
      },
    ],
  },
]
