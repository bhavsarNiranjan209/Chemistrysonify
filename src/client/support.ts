import { play, stop } from '../audio/engine'
import { English } from '../i18n/en.js'
import { contribution, previews } from '../lib/contributions'
import { href } from '../lib/paths'

const picker = document.querySelector<HTMLElement>('.picker')!
const custom = picker.querySelector<HTMLInputElement>('input[value=custom]')!
const field = picker.querySelector<HTMLInputElement>('#custom-usd')!
const customFormula = picker.querySelector<HTMLElement>('[data-custom-formula]')!
const error = picker.querySelector<HTMLElement>('#amount-error')!
const total = picker.querySelector('output')!
const buttonAmount = picker.querySelector<HTMLElement>('[data-preview] bdi')!
const orbit = document.querySelector<SVGCircleElement>('[data-orbit]')!
const models = document.querySelectorAll<SVGGElement>('[data-molecule]')
const captions = document.querySelectorAll<HTMLElement>('[data-caption]')
const formulaLabels = new Map(
  Array.from(captions, (caption) => [
    caption.dataset.caption,
    caption.querySelector('bdi')!.textContent,
  ]),
)
const listen = document.querySelector<HTMLButtonElement>('[data-listen]')!
const playLabel = listen.querySelector<HTMLElement>('[data-play]')!
const stopLabel = listen.querySelector<HTMLElement>('[data-stop]')!
const audioError = document.querySelector<HTMLElement>('.audio-error')!

function endPreview() {
  stop()
  playLabel.hidden = false
  stopLabel.hidden = true
}

function render() {
  const selected = picker.querySelector<HTMLInputElement>('input:checked')!
  const amount = contribution(selected === custom ? field.value : selected.value)
  const invalid = !amount && !!field.value.trim()
  error.hidden = !invalid
  field.setAttribute('aria-invalid', String(invalid))
  total.textContent = amount ?? '—'
  buttonAmount.textContent = amount ?? ''

  // The dot moves within each range as well as between the preset molecules.
  const dollars = amount ? Number(amount.slice(1)) : 0
  const selectedModel = dollars ? previews.findLast((item) => dollars >= item.min) : undefined
  // Keep the formula visible when a mobile keyboard pushes the figure offscreen.
  customFormula.textContent = custom.checked
    ? (formulaLabels.get(selectedModel?.formula) ?? '')
    : ''
  const angle = Math.log1p(dollars) * 1.15
  orbit.setAttribute('cx', String(245 * Math.cos(angle)))
  orbit.setAttribute('cy', String(88 * Math.sin(angle)))
  orbit.toggleAttribute('hidden', !amount)
  if (listen.dataset.formula === (selectedModel?.formula ?? '')) return
  endPreview()
  audioError.hidden = true
  listen.disabled = !selectedModel
  listen.dataset.formula = selectedModel?.formula ?? ''
  models.forEach((model) =>
    model.toggleAttribute('data-active', model.dataset.molecule === selectedModel?.formula),
  )
  captions.forEach((caption) => {
    caption.hidden = caption.dataset.caption !== selectedModel?.formula
  })
}

listen.addEventListener('click', async () => {
  if (playLabel.hidden) return endPreview()
  const caption = document.querySelector<HTMLElement>('[data-caption]:not([hidden])')
  if (!caption) return
  audioError.hidden = true
  playLabel.hidden = true
  stopLabel.hidden = false
  try {
    await play(JSON.parse(caption.dataset.score!), { instrument: 'bell', volume: 0.42 }, endPreview)
  } catch {
    endPreview()
    audioError.hidden = false
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) endPreview()
})
window.addEventListener('pagehide', endPreview)
function enterCustom() {
  custom.checked = true
  render()
}
field.addEventListener('input', enterCustom)
field.addEventListener('focus', enterCustom)
picker.addEventListener('change', (event) => {
  if (event.target === custom) field.focus()
  render()
})
window.addEventListener('pageshow', render)
render()

// These examples are local dialogs only. No URL parameter or client state proves a payment.
document.querySelectorAll<HTMLButtonElement>('[data-result]').forEach((button) => {
  const dialog = document.getElementById(button.getAttribute('aria-controls')!) as HTMLDialogElement
  button.onclick = () => {
    endPreview()
    dialog.showModal()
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
