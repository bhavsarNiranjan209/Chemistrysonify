import {
  attributes,
  counts,
  fragments,
  ignored,
  keyOf,
  normalize,
  technical,
} from '../i18n/messages.js'
import { languages } from '../i18n/locales.js'

const picker = document.querySelector<HTMLElement>('#languages')!
const options = picker.querySelectorAll<HTMLButtonElement>('button[lang]')
const root = document.documentElement
type Locale = keyof typeof languages
type Dictionary = Record<string, string>
declare global {
  interface Document {
    localize?: (text: string) => string
  }
}
let messages: Dictionary = {}
let version = 0

function localize(text: string) {
  const content = fragments(text)
    .map((part: string) => {
      const source = normalize(part)
      const key = keyOf(source)
      if (!key || technical(key) || !Object.hasOwn(messages, key)) return part
      const numbers = source.match(counts) ?? []
      let offset = 0
      const translated = messages[key].replace(/#/g, () => numbers[offset++] ?? '#')
      const prefix = source.match(/^\d+\. +/)?.[0] ?? ''
      const suffix = source.match(/^(?:Atomic number|Period|Group|group)( \d+)$/)?.[1] ?? ''
      return part.replace(source, () => prefix + translated + suffix)
    })
    .join('')
  return content === normalize(text) ? text : text.replace(text.trim(), () => content)
}

// Remember the source independently for each slot. A client update replaces that source.
const originals = new WeakMap<Node, Map<string, { source: string; rendered: string }>>()
function translate(node: Node, attr = '') {
  const current = attr ? (node as Element).getAttribute(attr) : node.nodeValue
  if (!current?.trim()) return
  const slots = originals.get(node) ?? new Map()
  const last = slots.get(attr)
  const source = current === last?.rendered ? last.source : current
  const rendered = localize(source)
  if (rendered === current) return
  slots.set(attr, { source, rendered })
  originals.set(node, slots)
  if (attr) (node as Element).setAttribute(attr, rendered)
  else node.nodeValue = rendered
}
function visit(node: Node) {
  if (node instanceof Text) {
    translate(node)
    return
  }
  if (!(node instanceof Element) || node.matches(ignored)) return
  // English periodic-table names contain a discretionary break before their suffix.
  if (node.matches('.element-name') && node.querySelector('wbr'))
    node.replaceChildren(node.textContent ?? '')
  if (node instanceof HTMLOptionElement && !node.hasAttribute('value'))
    node.setAttribute('value', node.value)
  attributes.forEach((name) => translate(node, name))
  if (
    node.matches(
      'meta[name=description], meta[property="og:title"],meta[property="og:description"],meta[name="twitter:title"],meta[name="twitter:description"]',
    )
  )
    translate(node, 'content')
  node.childNodes.forEach(visit)
}
const changes = new MutationObserver((records) => {
  records.forEach((record) => {
    const parent = record.target instanceof Element ? record.target : record.target.parentElement
    if (!parent || parent.closest(ignored)) return
    if (record.type === 'attributes') translate(parent, record.attributeName!)
    else if (record.type === 'characterData') translate(record.target)
    else record.addedNodes.forEach(visit)
  })
})

// The FAQ is static in English. Sync its structured data only when a language is applied.
function syncFaq(locale: Locale) {
  const schema = document.querySelector<HTMLScriptElement>('#faq-schema')
  if (!schema) return
  const data = JSON.parse(schema.textContent!)
  data.inLanguage = locale
  data.name = document.title
  data.description = document.querySelector<HTMLMetaElement>('meta[name=description]')!.content
  document.querySelectorAll('main details').forEach((entry, i) => {
    data.mainEntity[i].name = entry.querySelector('summary')!.textContent!.trim()
    data.mainEntity[i].acceptedAnswer.text = entry.querySelector('p')!.textContent!.trim()
  })
  schema.textContent = JSON.stringify(data).replaceAll('<', '\\u003c')
}

async function apply(locale: Locale, save = false) {
  const token = ++version
  const alert = picker.querySelector<HTMLElement>('[role=alert]')!
  alert.textContent = ''
  picker.setAttribute('aria-busy', 'true')
  try {
    let data: Dictionary = {}
    if (locale !== 'en-US') {
      const response = await fetch(picker.dataset.bundles + locale + '.json')
      if (!response.ok) throw Error()
      data = await response.json()
    }
    if (token !== version) return
    changes.disconnect()
    messages = data
    document.localize = localize
    root.lang = locale
    root.dir = locale === 'ar' ? 'rtl' : 'ltr'
    visit(document.head)
    visit(document.body)
    syncFaq(locale)
    options.forEach((button) =>
      button.setAttribute('aria-pressed', String(button.value === locale)),
    )
    document.querySelectorAll('[data-locale-code]').forEach((code) => {
      code.textContent = locale.toUpperCase()
    })
    const name = document.querySelector('[data-locale-name]')
    if (name) {
      name.textContent = languages[locale]
      name.setAttribute('lang', locale)
    }
    if (locale !== 'en-US')
      changes.observe(document.body, {
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: attributes,
        subtree: true,
      })
    document.dispatchEvent(new Event('localechange'))
    if (save) {
      try {
        localStorage.setItem('cs-language', locale)
      } catch {
        /* Current page only. */
      }
      picker.hidePopover()
    }
  } catch {
    if (token !== version) return
    if (!save) {
      root.lang = 'en-US'
      root.dir = 'ltr'
    }
    alert.textContent = localize('Could not load this language. Try again.')
  } finally {
    if (token === version) picker.removeAttribute('aria-busy')
  }
}
options.forEach((button) => {
  button.onclick = () => void apply(button.value as Locale, true)
})
document.querySelector('[data-english]')?.addEventListener('click', () => void apply('en-US', true))
if (root.lang !== 'en-US' && Object.hasOwn(languages, root.lang)) void apply(root.lang as Locale)
else {
  root.lang = 'en-US'
  root.dir = 'ltr'
}
picker.addEventListener('beforetoggle', (event) => {
  if ((event as ToggleEvent).newState === 'closed') {
    version++
    picker.removeAttribute('aria-busy')
  }
})
picker.addEventListener('keydown', (event) => {
  const index = Array.from(options).findIndex((button) => button === event.target)
  const next = new Map([
    ['ArrowDown', index + 1],
    ['ArrowUp', index - 1],
    ['Home', 0],
    ['End', options.length - 1],
  ]).get(event.key)
  if (next === undefined) return
  event.preventDefault()
  options[(next + options.length) % options.length].focus()
})
function focusChoice() {
  if (!picker.matches(':popover-open')) return
  picker.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
}
picker.addEventListener('toggle', focusChoice)
focusChoice()
