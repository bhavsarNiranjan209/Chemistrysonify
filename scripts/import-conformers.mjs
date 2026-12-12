// Maintenance command. Production builds read the bundled snapshot without network access.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseFormula } from '../src/chem/formula-parser.ts'
const json = (name) => JSON.parse(readFileSync('src/data/' + name + '.json', 'utf8'))
const records = json('conformers'),
  elements = json('elements'),
  people = json('scientists')
const inputs = new Map(json('playables').map((p) => [p.id, p]))
const key = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const candidates = [
  ...json('studio-presets'),
  ...people.flatMap((p) =>
    p.items
      .filter((i) => i.type === 'T7' && i.status === 'ready')
      .map((i) => ({ name: i.title, formula: inputs.get(i.playableRef).formula })),
  ),
]
const names = new Map([
  ['Chlorofluorocarbon', 'trichlorofluoromethane'],
  ['DNA base — Adenine', 'Adenine'],
  ['DNA base — Guanine', 'Guanine'],
  ['Vitamin B1 (thiamine cation)', 'thiamine'],
  ['Carbocation — CH3+', 'methyl cation'],
  ['Cryptand [2.2.2]', 'cryptand 222'],
])
const generic = new Set([
  'Crown ether',
  'Penicillin',
  'Chlorofluorocarbon',
  'Imidazolidinone catalyst (1st gen)',
  'Potassium ion complex',
])
for (const { name: original, formula } of candidates.filter(
  (p, i, a) => a.findIndex((q) => q.name === p.name && q.formula === p.formula) === i,
)) {
  const name = names.get(original) ?? original
  if (elements.some((e) => e.symbol === formula) || generic.has(name) || records[key(name)])
    continue
  const url =
    'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/' +
    encodeURIComponent(name) +
    '/record/JSON?record_type=3d'
  const body = execFileSync('curl.exe', ['-sS', '--retry', '2', '--max-time', '30', url], {
    encoding: 'utf8',
    maxBuffer: 8000000,
  })
  const data = JSON.parse(body)
  if (data.Fault?.Code === 'PUGREST.NotFound' || data.Fault?.Code === 'PUGREST.BadRequest') {
    console.log('No record:', name)
    continue
  }
  if (data.Fault) throw Error(JSON.stringify(data.Fault))
  if (data.PC_Compounds?.length !== 1) continue
  const c = data.PC_Compounds[0],
    coords = c.coords?.[0],
    conf = coords?.conformers?.[0]
  const id = conf?.data?.find((d) => d.urn.label === 'Conformer' && d.urn.name === 'ID')?.value.sval
  if (!id || !conf.z || !c.bonds) continue
  const f = parseFormula(formula, elements)
  const counts = {},
    atoms = coords.aid.map((aid, i) => {
      const n = c.atoms.element[c.atoms.aid.indexOf(aid)],
        sym = elements.find((e) => e.number === n).symbol
      counts[sym] = (counts[sym] ?? 0) + 1
      return [n, conf.x[i], conf.y[i], conf.z[i]]
    })
  if (
    (c.charge ?? (c.atoms.charge ?? []).reduce((q, entry) => q + entry.value, 0)) !== f.charge ||
    Object.entries({ ...counts, ...f.counts }).some(([s]) => counts[s] !== f.counts[s])
  ) {
    console.log('Identity mismatch:', name)
    continue
  }
  const bonds = c.bonds.aid1.map((aid, i) => [
    coords.aid.indexOf(aid),
    coords.aid.indexOf(c.bonds.aid2[i]),
    c.bonds.order[i],
  ])
  if (
    !atoms.flat().every(Number.isFinite) ||
    !bonds.every(([a, b, o]) => a >= 0 && b >= 0 && [1, 2, 3].includes(o))
  )
    continue
  records[key(name)] = { cid: c.id.id.cid, conformer: id, atoms, bonds, name: original, formula }
  console.log('Verified', original, id)
  await new Promise((done) => setTimeout(done, 230))
}
writeFileSync('src/data/conformers.json', JSON.stringify(records) + '\n')
