export const routes = [
  {
    id: 'home',
    path: '',
    label: 'Home',
    title: 'Turn Chemistry Into Sound',
    description:
      'Play a formula, explore the periodic table and turn element properties into sound in your browser.',
  },
  {
    id: 'create',
    path: 'create/',
    label: 'Create',
    title: 'Create in the sound studio',
    description:
      'Balance equations, hear six chemistry mappings and export a formula as audio, MIDI or a diagram.',
  },
  {
    id: 'library',
    path: 'library/',
    label: 'Library',
    title: 'Library · Special Chemistry and elements',
    description:
      'Play Special Chemistry formulas and reactions, inspect 2D and 3D models and compare all 118 elements.',
  },
  {
    id: 'scientists',
    path: 'scientists/',
    label: 'Scientists',
    title: 'Chemistry scientists',
    description: 'Browse 100 scientists and their manuscript items by field, birth year and type.',
  },
  {
    id: 'how',
    path: 'how-it-works/',
    label: 'How It Works',
    title: 'How chemistry becomes sound',
    description:
      'Follow one formula from atom counts through a musical scale to a synthesized note.',
  },
  {
    id: 'about',
    path: 'about/',
    label: 'About',
    title: 'About ChemistrySonify',
    description:
      'Explore the mission, scientific sources, privacy and future of this student-founded instrument.',
  },
  {
    id: 'privacy',
    path: 'privacy/',
    label: 'Privacy',
    title: 'Privacy Policy',
    description:
      'ChemistrySonify Privacy Policy explaining data collection, user rights, and contact information.',
  },
  {
    id: 'terms',
    path: 'terms/',
    label: 'Terms',
    title: 'Terms of Service',
    description:
      "ChemistrySonify's Terms of Service - Educational use only, no warranties, no monetization currently.",
  },
  {
    id: 'contact',
    path: 'contact/',
    label: 'Contact',
    title: 'Contact',
    description: 'Contact ChemistrySonify via email for questions or assistance.',
  },
  {
    id: 'missing',
    path: '404.html',
    label: '404',
    title: 'Page not found',
    description: 'Return to ChemistrySonify or explore the element library.',
  },
]
const paths = {
  globe:
    '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M2.5 12h19"/>',
  atom: '<ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-38 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(38 12 12)"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  external: '<path d="M6 18 18 6M7 6h11v11"/>',
  wave: '<path d="M2 12h3l2-6 3 13 4-16 3 13 2-4h3"/>',
  play: '<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
}
export const icon = (name: keyof typeof paths) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
  paths[name] +
  '</svg>'
