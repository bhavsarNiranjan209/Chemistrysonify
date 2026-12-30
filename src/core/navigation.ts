export const routes = [
  {
    id: 'home',
    path: '',
    label: 'Home',
    title: 'Chemistry sonification · Turn chemistry into sound',
    description:
      'Play a formula, explore the periodic table and turn element properties into sound in your browser.',
  },
  {
    id: 'create',
    path: 'create/',
    label: 'Create',
    title: 'Create · Turn a formula into sound',
    description: 'Balance an equation and export your score as WAV or MIDI.',
  },
  {
    id: 'library',
    path: 'library/',
    label: 'Library',
    title: 'Element library · Periodic table',
    description: 'Compare all 118 elements and hear periodic trends.',
  },
  {
    id: 'discover',
    path: 'discover/',
    label: 'Discover',
    title: 'Special Chemistry · Molecules · Reactions',
    description: 'Hear a formula, explore a reaction or turn a molecule in 3D.',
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
    id: 'blog',
    path: 'blog/',
    label: 'Blog',
    title: 'Blog · Chemistry sonification',
    description: 'Stories about chemistry, sound and how we build ChemistrySonify.',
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
    description: 'The rules for learning, creating and sharing with ChemistrySonify.',
  },
  {
    id: 'contact',
    path: 'contact/',
    label: 'Contact',
    title: 'Contact',
    description: 'Contact ChemistrySonify via email for questions or assistance.',
  },
  {
    id: 'support',
    path: 'support/',
    label: 'Support',
    title: 'Support ChemistrySonify',
    description:
      'Explore one-time support options and other ways to help keep ChemistrySonify free.',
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
  atom: '<path d="m6 16 6-9 6 9"/><circle cx="12" cy="7" r="4" fill="currentColor"/><circle cx="5" cy="17" r="2.8" fill="currentColor"/><circle cx="19" cy="17" r="2.8" fill="currentColor"/>',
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
