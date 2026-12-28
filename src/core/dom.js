import { href } from '../lib/paths.ts'

export const $ = (selector, parent = document) => parent.querySelector(selector)
export function node(tag, text, className) {
  const element = document.createElement(tag)
  if (text != null) element.textContent = text
  if (className) element.className = className
  return element
}
export function button(label, handler, className = '') {
  const b = node('button', label, className)
  b.type = 'button'
  b.addEventListener('click', handler)
  return b
}
export function options(select, entries) {
  for (const entry of entries) {
    const [value, label] = Array.isArray(entry) ? entry : [entry, entry]
    select.add(new Option(label, value))
  }
}
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('cs-' + key)) ?? fallback
  } catch {
    return fallback
  }
}
export function save(key, value) {
  try {
    localStorage.setItem('cs-' + key, JSON.stringify(value))
  } catch {
    /* private storage */
  }
}
export function route(page = '', params = {}) {
  const query = new URLSearchParams(params).toString()
  return href(page + (page ? '/' : '') + (query ? '?' + query : ''))
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const anchor = node('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
export function table(headers, rows, caption) {
  const out = node('table')
  out.createCaption().textContent = caption
  out.caption.className = 'sr'
  const head = out.createTHead().insertRow()
  headers.forEach((title) => {
    const th = node('th', title)
    th.scope = 'col'
    head.append(th)
  })
  const body = out.createTBody()
  rows.forEach((values) => {
    const row = body.insertRow()
    values.forEach((value) => {
      row.insertCell().textContent = value ?? 'Not available'
    })
  })
  return out
}
