import { siteConfig } from '../../site.config.js'
import { href } from './paths'
import { languages } from '../i18n/locales.js'

export interface PageMetadata {
  title: string
  description: string
  path: string
  section?: string
  faq?: readonly { question: string; answer: string }[]
  article?: { published: string; cover: string; alt: string; media: boolean }
  person?: { name: string; biography: string; fieldLabel: string }
  element?: { name: string; symbol: string; number: number; description: string }
  entries?: { name: string; path: string }[]
}

const absolute = (path: string) => new URL(href(path), siteConfig.siteUrl).href
const parents: Record<string, string> = {
  elements: 'Elements',
  scientists: 'Scientists',
  blog: 'Blog',
}
const home = absolute('')

export function pageMetadata(props: PageMetadata) {
  const { path, title, description, person, element, entries, article, faq } = props
  const url = absolute(path)
  const fullTitle = title + ' · ChemistrySonify'
  const image = article ? new URL(article.cover, siteConfig.siteUrl).href : absolute('og-image.png')
  const indexable = path !== '404.html'
  const alternates = indexable
    ? [...Object.keys(languages), 'x-default'].map((code) => ({
        code,
        url: absolute(['en-US', 'x-default'].includes(code) ? path : code + '/' + path),
      }))
    : []
  const [directory, child] = path.split('/')
  const crumbs = [{ name: 'Home', item: home }]
  if (child && parents[directory])
    crumbs.push({ name: parents[directory], item: absolute(directory + '/') })
  if (path) crumbs.push({ name: element?.name ?? person?.name ?? title, item: url })

  function mainEntity() {
    if (faq)
      return faq.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      }))
    if (person)
      return {
        '@type': 'Person',
        '@id': url + '#person',
        name: person.name,
        url,
        description: person.biography,
        knowsAbout: person.fieldLabel,
      }
    if (element)
      return {
        '@type': 'DefinedTerm',
        '@id': url + '#element',
        name: element.name,
        termCode: element.symbol,
        description: element.description,
        inDefinedTermSet: absolute('elements/'),
        sameAs: 'https://pubchem.ncbi.nlm.nih.gov/element/' + element.number,
      }
    if (entries?.length)
      return {
        '@type': 'ItemList',
        numberOfItems: entries.length,
        itemListElement: entries.map((entry, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: entry.name,
          url: absolute(entry.path),
        })),
      }
    if (path === 'create/')
      return {
        '@type': ['SoftwareApplication', 'WebApplication'],
        '@id': url + '#studio',
        url,
        name: 'ChemistrySonify Studio',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        isAccessibleForFree: true,
        description,
      }
    if (article)
      return {
        '@type': 'BlogPosting',
        url,
        headline: title,
        image,
        datePublished: article.published,
        description,
      }
    if (path === 'blog/') return { '@type': 'Blog', name: title, url }
  }

  const structured = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': faq
      ? 'FAQPage'
      : person
        ? 'ProfilePage'
        : entries?.length
          ? 'CollectionPage'
          : path === 'about/'
            ? 'AboutPage'
            : path === 'contact/'
              ? 'ContactPage'
              : 'WebPage',
    '@id': url + '#page',
    url,
    name: fullTitle,
    description,
    image,
    inLanguage: 'en-US',
    isPartOf: {
      '@type': 'WebSite',
      '@id': home + '#website',
      url: home,
      name: 'ChemistrySonify',
      publisher: {
        '@type': 'Organization',
        '@id': home + '#publisher',
        name: 'ChemistrySonify',
        url: home,
        logo: absolute('icon-512.png'),
      },
    },
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        ...crumb,
      })),
    },
    mainEntity: mainEntity(),
  }).replaceAll('<', '\\u003c')
  return { fullTitle, url, image, structured, indexable, alternates, crumbs }
}
