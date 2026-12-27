import { English } from '../i18n/en.js'
import {
  benchPreview,
  contribution,
  formatAmount,
  maximum,
  suggested,
  treats,
} from '../lib/contributions'
import { href } from '../lib/paths'
import { celebrate, playEffect, silence } from './support-effects'

const picker = document.querySelector<HTMLElement>('.picker')!
const field = picker.querySelector<HTMLInputElement>('#custom-usd')!
const error = picker.querySelector<HTMLElement>('#amount-error')!
const total = picker.querySelector('output')!
const cards = picker.querySelectorAll<HTMLButtonElement>('[data-treat]')
const quick = picker.querySelectorAll<HTMLButtonElement>('[data-amount]')
const bench = document.querySelector<HTMLElement>('.bench')!
const positions = bench.querySelectorAll<SVGGElement>('[data-position]')
const count = bench.querySelector<HTMLElement>('[data-count]')!
const more = bench.querySelector<HTMLElement>('[data-more]')!
const sound = bench.querySelector<HTMLButtonElement>('[data-sound]')!
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let selected: (typeof treats)[number] = suggested
let amount: number | null = suggested.price

function effect(name: Parameters<typeof playEffect>[0]) {
  if (sound.ariaPressed === 'true') playEffect(name)
}
sound.onclick = () => {
  const enabled = sound.ariaPressed !== 'true'
  sound.ariaPressed = String(enabled)
  sound.querySelectorAll('span').forEach((span, i) => {
    span.hidden = enabled ? i === 1 : i === 0
  })
  if (enabled) effect('clink')
  else silence()
}
window.addEventListener('pagehide', silence)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) silence()
})

function render() {
  amount = contribution(field.value)
  error.hidden = amount !== null
  field.setAttribute('aria-invalid', String(!error.hidden))
  cards.forEach((card) =>
    card.setAttribute('aria-pressed', String(card.dataset.treat === selected.id)),
  )
  quick.forEach((button) =>
    button.setAttribute('aria-pressed', String(Number(button.dataset.amount) === amount)),
  )
  const value = amount ? formatAmount(amount) : '—'
  if (total.textContent !== value && !reduced.matches) {
    total.getAnimations().forEach((animation) => animation.cancel())
    total.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
      260,
    )
  }
  total.textContent = value
  picker.querySelectorAll('.checkout bdi').forEach((node) => {
    node.textContent = amount ? value : ''
  })

  const preview = amount ? benchPreview(amount, selected) : null
  bench.querySelectorAll<HTMLElement>('[data-caption]').forEach((el) => {
    el.hidden = el.dataset.caption !== preview?.item
  })
  bench.querySelectorAll<HTMLElement>('[data-label]').forEach((el) => {
    el.hidden = el.dataset.label !== preview?.label
  })
  count.hidden = !preview || preview.item === 'diamond'
  count.textContent = preview?.count ? '× ' + preview.count.toLocaleString('en-US') : '< 1'
  more.hidden = !preview || preview.count <= preview.shown
  const size = preview?.shown ?? 0
  const spacing = size <= 3 ? 160 : size <= 5 ? 124 : size <= 7 ? 100 : 86
  const scale =
    preview?.item === 'diamond' ? 2.1 : size === 1 ? 1.85 : size <= 3 ? 1.35 : size <= 5 ? 1 : 0.86
  positions.forEach((slot, i) => {
    if (!preview || i >= size) {
      slot.setAttribute('display', 'none')
      return
    }
    const use = slot.querySelector('use')!
    const source = '#' + preview.item
    const entering = slot.hasAttribute('display') || use.getAttribute('href') !== source
    slot.style.setProperty('--delay', i * 55 + 'ms')
    slot.removeAttribute('display')
    slot.setAttribute(
      'transform',
      'translate(' + (350 + (i - (size - 1) / 2) * spacing) + ' 284) scale(' + scale + ')',
    )
    if (entering) {
      use.setAttribute('href', source)
      const item = slot.querySelector('.item')!
      item.classList.add('enter')
    }
  })
}
bench.addEventListener('animationend', (event) => {
  if (event.target instanceof SVGGElement) event.target.classList.remove('enter')
})
cards.forEach((card, i) => {
  card.onclick = () => {
    selected = treats[i]
    field.value = String(selected.price)
    render()
    effect(selected.id)
  }
})
quick.forEach((button) => {
  button.onclick = () => {
    const previous = amount
    field.value = button.dataset.amount!
    render()
    effect(previous && amount && amount < previous ? 'tick' : selected.id)
  }
})
field.oninput = () => {
  const previous = amount
  render()
  if (amount === maximum && previous !== maximum) effect('diamond')
}
window.addEventListener('pageshow', render)
render()

// These examples are local dialogs only. No URL parameter or client state proves a payment.
picker.querySelectorAll<HTMLButtonElement>('[data-result]').forEach((button) => {
  const dialog = document.getElementById(button.getAttribute('aria-controls')!) as HTMLDialogElement
  const confetti = dialog.querySelector<HTMLElement>('.confetti')
  button.onclick = () => {
    dialog.showModal()
    if (confetti) {
      effect('cheers')
      if (!reduced.matches) {
        bench.toggleAttribute('data-cheers', true)
        celebrate(confetti)
      }
    }
  }
  dialog.onclose = () => {
    confetti?.replaceChildren()
    bench.removeAttribute('data-cheers')
    button.focus({ preventScroll: true })
  }
  dialog.querySelector<HTMLButtonElement>('[data-dismiss]')!.onclick = () => dialog.close()
})

const share = picker.querySelector<HTMLButtonElement>('[data-share]')!
const status = picker.querySelector<HTMLElement>('[data-share-status]')!
const manual = picker.querySelector<HTMLLabelElement>('.manual')!
share.onclick = async () => {
  // Share the public instrument. Never include a contribution, selection or return URL.
  const url = new URL(href(), location.origin).href
  manual.hidden = true
  status.textContent = ''
  if (navigator.share) {
    try {
      await navigator.share({ title: 'ChemistrySonify', url })
      status.textContent = English.messages.shareSuccess
      return
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') {
        status.textContent = English.messages.shareCancelled
        return
      }
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    status.textContent = English.messages.copySuccess
  } catch {
    manual.hidden = false
    const link = manual.querySelector('input')!
    link.value = url
    link.select()
  }
}
