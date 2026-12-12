import assert from 'node:assert/strict'

export function readRules(source) {
  const rules = []
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    if (!line.startsWith(' ') && !line.startsWith('\t')) {
      rules.push({ path: line.trim(), headers: {} })
      continue
    }
    const delimiter = line.indexOf(':')
    assert.ok(rules.length && delimiter > 0, 'Invalid static host header line: ' + line)
    rules.at(-1).headers[line.slice(0, delimiter).trim().toLowerCase()] = line
      .slice(delimiter + 1)
      .trim()
  }
  return rules
}

export function headersAt(path, rules) {
  const headers = {}
  for (const rule of rules) {
    const matches = rule.path.endsWith('*')
      ? path.startsWith(rule.path.slice(0, -1))
      : path === rule.path
    if (matches) Object.assign(headers, rule.headers)
  }
  return headers
}
