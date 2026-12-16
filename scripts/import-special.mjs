// Maintenance only. Two batched PubChem requests, independent of offline builds.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { collections } from '../src/data/special.ts'

const ids = [...new Set(collections.flatMap((group) => group.items.flatMap((item) => item.cids)))]
const get = (cids, path) =>
  JSON.parse(
    execFileSync(
      process.platform === 'win32' ? 'curl.exe' : 'curl',
      [
        '-fsSL',
        'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/' + cids.join(',') + '/' + path,
      ],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    ),
  )
const { Properties } = get(ids, 'property/Title,MolecularFormula/JSON').PropertyTable
const models = get(
  ids.filter((id) => id !== 783),
  'JSON?record_type=3d',
).PC_Compounds
const rows = ids.map((cid) => {
  const { Title: name, MolecularFormula: formula } = Properties.find((p) => p.CID === cid)
  // PubChem has no 3D conformer for H2. Use the NIST CCCBDB experimental geometry (Å).
  if (cid === 783)
    return {
      cid,
      name,
      formula,
      conformer: null,
      atoms: [
        [1, 0, 0, 0, 0],
        [1, 0, 0, 0.7414, 0],
      ],
      bonds: [[0, 1, 1]],
    }
  const record = models.find((r) => r.id.id.cid === cid)
  const {
    aid,
    conformers: [conf],
  } = record.coords[0]
  const conformer = conf.data.find((d) => d.urn.label === 'Conformer' && d.urn.name === 'ID').value
    .sval
  const atoms = aid.map((id, i) => [
    record.atoms.element[record.atoms.aid.indexOf(id)],
    conf.x[i],
    conf.y[i],
    conf.z[i],
    record.atoms.charge?.find((c) => c.aid === id)?.value ?? 0,
  ])
  const bonds = record.bonds.aid1.map((id, i) => [
    aid.indexOf(id),
    aid.indexOf(record.bonds.aid2[i]),
    record.bonds.order[i],
  ])
  return { cid, name, formula, conformer, atoms, bonds }
})
writeFileSync(
  'src/data/special-structures.json',
  '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n',
)
console.log('Saved', rows.length, 'reference structures. Run npm test to check the snapshot.')
