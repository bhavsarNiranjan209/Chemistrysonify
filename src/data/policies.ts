export const inbox = 'chemistrysonify@gmail.com'
type Section = { id: string; title: string; text: string[]; link?: 'credits' | 'email' }
const sources: Section = {
  id: 'sources',
  title: 'Scientific data sources',
  text: ['We use public scientific datasets. Their original licences apply.'],
  link: 'credits',
}
const support: Section = {
  id: 'contact',
  title: 'Contact us',
  text: ['Emails go to our shared inbox. We use your address and message to respond.'],
  link: 'email',
}
const donations: Section = {
  id: 'monetization',
  title: 'Donations and contributions',
  text: [
    'Access is free. We currently accept no donations. Any future donations will be non-refundable unless required by law and will not be tax-deductible.',
  ],
}
const safety: Section = {
  id: 'educational',
  title: 'Educational use only',
  text: [
    'Models and sounds are educational interpretations. Never use them to make laboratory or safety decisions.',
  ],
}
export const policies: Record<'privacy' | 'terms', Section[]> = {
  privacy: [
    {
      id: 'data-collect',
      title: 'Your device',
      text: [
        'Your browser saves your theme, language, favourites and basket until you clear site data.',
        'A temporary link lets the Studio play a scientist’s work once in the same tab.',
      ],
    },
    {
      id: 'data-not-collect',
      title: 'Cookies and ads',
      text: [
        'We use no cookies, analytics or advertising. The host may log your IP address and the pages you request.',
      ],
    },
    {
      id: 'exports',
      title: 'Shared links',
      text: [
        'Studio links can include formulas and settings. Anyone with the link can read them. Leave personal information out.',
        'Your browser creates audio, images and videos locally. Check your downloads or the app you shared with.',
      ],
    },
    {
      id: 'age',
      title: 'Age restrictions',
      text: ['ChemistrySonify is for ages 14 and up. No account is required.'],
    },
    {
      id: 'rights',
      title: 'Your rights',
      text: [
        'Clearing site data resets your preferences. For access to or deletion of email correspondence, write to us.',
      ],
      link: 'email',
    },
    sources,
    support,
  ],
  terms: [
    {
      id: 'agreement',
      title: 'Agreement',
      text: [
        'By using the site, you accept these terms.',
        'ChemistrySonify is for ages 14 and up. No account is required.',
      ],
    },
    safety,
    {
      id: 'accuracy',
      title: 'Content accuracy',
      text: ['Data can contain errors. Check original sources before relying on a value.'],
    },
    {
      id: 'license',
      title: 'License agreement',
      text: [
        'You may share your exports. Respect source licences and credit the original data providers.',
        'We use public scientific datasets. Their original licences apply.',
      ],
      link: 'credits',
    },
    donations,
    {
      id: 'warranties',
      title: 'Warranties and liability',
      text: [
        'We provide the site as is, without guarantees. These terms do not limit rights protected by law.',
      ],
    },
    {
      id: 'changes',
      title: 'Changes to terms',
      text: ['We will publish revisions here with a new date.'],
      link: 'email',
    },
  ],
}
