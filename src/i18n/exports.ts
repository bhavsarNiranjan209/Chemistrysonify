// These messages are rendered outside translated DOM text nodes. Keep substitutions
// separate so each language can choose its own word order.
export const exportTemplates = {
  preview2D: '2D preview of {title}',
  preview3D: '3D preview of {title}',
  estimate: 'Estimated {size}',
  share: 'Listen to {title} by {name}.',
}

// Do not send arbitrary browser or codec error text to the status region.
export const exportErrors = [
  '3D rendering stopped. Try the 2D view.',
  '3D rendering unavailable. Switch the viewer to 2D.',
  'No verified structure available.',
  'No playable notes. Choose PNG or change the score.',
  'Choose a playable score before exporting audio.',
  'Choose a playable score before exporting MIDI.',
  'Offline audio export is unavailable in this browser.',
  'Could not encode the PNG.',
  'Could not encode the snapshot.',
  'This browser cannot encode MP4 or WebM with sound. Choose PNG or try another browser.',
]
export const exportFailed = 'Export failed. Try another setting.'

export function exportError(error: unknown) {
  return error instanceof Error && exportErrors.includes(error.message)
    ? error.message
    : exportFailed
}

export function exportText(source: string, values: Record<string, string> = {}) {
  const message = document.localize?.(source) ?? source
  return message.replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token)
}

export function exportUnit(
  value: number,
  unit: 'second' | 'kilobyte' | 'megabyte',
  digits: number,
) {
  return new Intl.NumberFormat(document.documentElement.lang, {
    style: 'unit',
    unit,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}
