export const fields = [
  ['number', 'Atomic number'],
  ['symbol', 'Symbol'],
  ['name', 'Name'],
  ['weight', 'Standard atomic weight'],
  ['group', 'Group'],
  ['period', 'Period'],
  ['block', 'Block'],
  ['category', 'Category'],
  ['configuration', 'Electron configuration'],
  ['shells', 'Electrons per shell'],
  ['state', 'Room-temperature state'],
  ['electronegativity', 'Electronegativity (Pauling)'],
  ['melting', 'Melting point (K)'],
  ['boiling', 'Boiling point (K)'],
  ['density', 'Density (g/cm³)'],
  ['radius', 'Van der Waals radius (pm)'],
  ['ionization', 'First ionization energy (eV)'],
  ['year', 'Discovery year'],
  ['discoverer', 'Discovery credit'],
  ['description', 'Description'],
]
export const valueOf = (e, key) =>
  Array.isArray(e[key]) ? e[key].join(' · ') : (e[key] ?? 'Not available')
export function position(element) {
  const n = element.number
  if (n >= 57 && n <= 71) return [n - 54, 8]
  if (n >= 89 && n <= 103) return [n - 86, 9]
  return [element.group, element.period]
}
export function populateTrends(select) {
  select.add(new Option('All elements', 'all'))
  for (const [name, count] of [
    ['period', 7],
    ['group', 18],
  ])
    for (let i = 1; i <= count; i++)
      select.add(new Option(name[0].toUpperCase() + name.slice(1) + ' ' + i, name + i))
  select.value = 'period3'
}
export function closeDialog(dialog) {
  if (!dialog.open || dialog.classList.contains('closing')) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    dialog.close()
    return
  }
  dialog.classList.add('closing')
  setTimeout(() => {
    dialog.classList.remove('closing')
    dialog.close()
  }, 180)
}
