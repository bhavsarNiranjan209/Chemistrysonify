import { siteConfig, isPlaceholder } from '../../site.config.js'
export const settings = [
  'mode',
  'instrument',
  'scale',
  'root',
  'range',
  'volume',
  'duration',
  'speed',
  'loop',
  'particles',
]
export function shareUrl(params) {
  const url = new URL(
    import.meta.env.BASE_URL + 'create/',
    isPlaceholder ? location.origin : siteConfig.siteUrl,
  )
  url.search = params.toString()
  return url.href
}
export function restoreControl(control, raw) {
  if (raw === null) return
  if (control.type === 'checkbox') {
    control.checked = raw === '1'
    return
  }
  if (control.tagName === 'SELECT') {
    if ([...control.options].some((o) => o.value === raw)) control.value = raw
    return
  }
  const number = Number(raw)
  if (Number.isFinite(number) && number >= Number(control.min) && number <= Number(control.max))
    control.value = raw
}
