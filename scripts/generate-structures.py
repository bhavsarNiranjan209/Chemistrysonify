"""Generate both display layouts from one indexed graph. Runtime requires no Python."""
import json
import math
import re
from pathlib import Path

import numpy as np
from ase.build import bulk
from ase.data import covalent_radii, reference_states
from ase.data.vdw import vdw_radii
from rdkit import Chem
from rdkit.Chem import AllChem, rdCoordGen, rdMolTransforms

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/data"
SOURCES = ROOT / "scripts/viewer-sources"
TABLE = Chem.GetPeriodicTable()


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def save(name, data):
    (DATA / name).write_text(json.dumps(data, allow_nan=False, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def rounded(values):
    return [round(float(x), 5) for x in values]


def include_boundary_sites(form):
    """Represent the closed unit cell, including periodic images on its faces."""
    from itertools import product
    cell = np.asarray(form["cell"])
    fractional = np.linalg.solve(cell.T, np.asarray(form["sites"]).T).T
    sites, occupancies, seen = [], [], set()
    for index, point in enumerate(fractional):
        # Source coordinates are rounded in angstroms. Snap only boundary sites.
        axes = [(0., 1.) if abs(x - round(x)) < 1e-5 else (x % 1.,) for x in point]
        for image in product(*axes):
            key = tuple(round(x, 6) for x in image)
            if key in seen:
                continue
            seen.add(key)
            sites.append(rounded(np.asarray(image) @ cell))
            if "occupancies" in form:
                occupancies.append(form["occupancies"][index])
    form["sites"] = sites
    if "occupancies" in form:
        form["occupancies"] = occupancies


def geometry(mol, name, formula, source, identity, reference=None):
    conf = mol.GetConformer()
    xyz = [rounded(conf.GetAtomPosition(i)) for i in range(mol.GetNumAtoms())]
    Chem.AssignStereochemistryFrom3D(mol)
    Chem.Kekulize(mol,clearAromaticFlags=True)
    layout = Chem.Mol(mol)
    rdCoordGen.AddCoords(layout)
    Chem.WedgeMolBonds(layout, layout.GetConformer())
    if not np.isfinite(layout.GetConformer().GetPositions()).all():
        AllChem.Compute2DCoords(layout)
    atoms = []
    for atom in layout.GetAtoms():
        i = atom.GetIdx()
        p = layout.GetConformer().GetAtomPosition(i)
        atoms.append(dict(el=atom.GetSymbol(), xyz=xyz[i], xy=rounded([p.x, -p.y]),
                          formal=atom.GetFormalCharge(), partial=None, pairs=None))
    bonds = []
    for b in layout.GetBonds():
        a, c = b.GetBeginAtomIdx(), b.GetEndAtomIdx()
        order = mol.GetBondBetweenAtoms(a, c).GetBondTypeAsDouble()
        bonds.append(dict(a=a, b=c, order=order, kind="covalent", stereo={
            "BEGINWEDGE":"wedge","BEGINDASH":"dash"}.get(str(b.GetBondDir()),""),
            length=round(math.dist(xyz[a], xyz[c]), 5)))
    for i, a in enumerate(atoms):
        z = mol.GetAtomWithIdx(i).GetAtomicNum()
        if z in (1, 6, 7, 8, 9, 15, 16, 17, 35, 53):
            count = TABLE.GetNOuterElecs(z) - a["formal"] - sum(b["order"] for b in bonds if i in (b["a"],b["b"])) - mol.GetAtomWithIdx(i).GetNumRadicalElectrons()
            if count >= 0 and count % 2 == 0:
                a["pairs"] = int(count/2)
    angle = None
    for a in mol.GetAtoms():
        neighbors = list(a.GetNeighbors())
        if len(neighbors) >= 2:
            ids = [neighbors[0].GetIdx(), a.GetIdx(), neighbors[1].GetIdx()]
            angle = dict(ids=ids, degrees=round(rdMolTransforms.GetAngleDeg(conf,*ids),2))
            break
    record = dict(id=identity,name=name,formula=formula,source=source,atoms=atoms,bonds=bonds,
                  angle=angle,shape="",dipole=None)
    if reference:
        for i,(a,ref) in enumerate(zip(atoms, reference["atoms"], strict=True)):
            assert a["el"] == ref["el"]
            a.update(xy=[ref["x"]/110,ref["y"]/110],partial=ref["q"],
                     pairs=sum(l["a"]==i for l in reference["lone"]))
        pairs = {(min(b["a"],b["b"]),max(b["a"],b["b"])): b for b in bonds}
        for i,j,order,stereo,length in reference["bonds"]:
            b = pairs[min(i,j),max(i,j)]
            assert b["order"] == order and abs(b["length"] - length) < .02
            b.update(a=i,b=j,stereo={"w":"wedge","d":"dash","":""}[stereo])
        a=reference["angle"]
        record.update(angle=dict(ids=[a["a"],a["v"],a["b"]],degrees=a["deg"]),
                      shape=reference["shape"],dipole=reference["dipole"])
    return record


def graph(numbers, bonds, charges, positions=None):
    obj = Chem.RWMol()
    for i,n in enumerate(numbers):
        a = Chem.Atom(n)
        a.SetNoImplicit(True)
        a.SetFormalCharge(charges.get(i,0))
        obj.AddAtom(a)
    for i,j,o in bonds:
        obj.AddBond(i,j,{1:Chem.BondType.SINGLE,2:Chem.BondType.DOUBLE,3:Chem.BondType.TRIPLE}[o])
    mol = obj.GetMol()
    Chem.SanitizeMol(mol)
    Chem.Kekulize(mol,clearAromaticFlags=True)
    if positions is None:
        if len(Chem.GetMolFrags(mol)) != 1:
            raise ValueError("Disconnected fragments need an independently sourced arrangement")
        if AllChem.EmbedMolecule(mol,randomSeed=2137) != 0:
            raise ValueError("No embedded coordinates")
        if mol.GetNumAtoms()>1 and AllChem.MMFFHasAllMoleculeParams(mol):
            AllChem.MMFFOptimizeMolecule(mol,maxIters=1000)
    else:
        conf=Chem.Conformer(len(numbers))
        for i,v in enumerate(positions):conf.SetAtomPosition(i,v)
        mol.AddConformer(conf)
    return mol


def reference_mol(ref, original):
    symbols=[a["el"] for a in ref["atoms"]]
    bonds=[b[:3] for b in ref["bonds"]]
    mol=graph([TABLE.GetAtomicNumber(s) for s in symbols],bonds,{})
    # Set internal coordinates on the explicit graph, preserving downstream groups.
    conf=mol.GetConformer()
    if ref["name"] in ("Water","Carbon dioxide","Ammonia","Methane"):
        angle=math.radians(ref["angle"]["deg"])
        length=ref["bonds"][0][4]
        if len(symbols)==3:
            points=[[0,0,0],[math.sin(angle/2),-math.cos(angle/2),0],[-math.sin(angle/2),-math.cos(angle/2),0]]
        elif len(symbols)==5:
            points=[[0,0,0]]+[[x/math.sqrt(3) for x in row] for row in [(1,1,1),(1,-1,-1),(-1,1,-1),(-1,-1,1)]]
        else:
            z=-math.sqrt((1+2*math.cos(angle))/3)
            points=[[0,0,0]]+[[math.sqrt(1-z*z)*math.cos(t),math.sqrt(1-z*z)*math.sin(t),z] for t in [0,2*math.pi/3,4*math.pi/3]]
        for i,p in enumerate(points):conf.SetAtomPosition(i,[x*length for x in p])
    else:
        for i,j,_,_,length in ref["bonds"]:rdMolTransforms.SetBondLength(conf,i,j,length)
        rdMolTransforms.SetAngleDeg(conf,1,2,3,ref["angle"]["deg"])
    return geometry(mol,ref["name"],ref["label"],"Supplied viewer reference · idealised geometry","reference-"+ref["label"],ref)


def mercurous_nitrite():
    """Symmetry-constrained fit to Table 2 of Samanta et al., 2011 (compound 1)."""
    from scipy.optimize import least_squares

    # Four independent sites, with their inversion partners in the other half.
    metal = np.array([1.270, 0., 0.])
    distances = [(0, 1, 2.201, .003), (0, 2, 2.613, .013),
                 (1, 3, 1.250, .002), (2, 3, 1.209, .002)]
    angles = [(1, 0, 2, 49.6, .5), (0, 1, 3, 107.9, 1.1),
              (4, 0, 1, 177., .4), (0, 2, 3, 88.2, 1.1),
              (4, 0, 2, 132.9, .3), (1, 3, 2, 114.3, 1.6)]

    def sites(v):
        return np.array([metal, [v[0], v[1], 0], v[2:5], v[5:8], -metal])

    def residual(v):
        p = sites(v)
        result = [(np.linalg.norm(p[i]-p[j])-length)/sigma for i,j,length,sigma in distances]
        for i,j,k,deg,sigma in angles:
            a,b = p[i]-p[j], p[k]-p[j]
            cosine=np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b))
            result.append((math.degrees(math.acos(np.clip(cosine,-1,1)))-deg)/sigma)
        return result

    fit = least_squares(residual, [3.47,.115,3.,-1.85,.4,4.,-1.,.25], max_nfev=4000)
    assert fit.success and max(abs(x) for x in residual(fit.x)) < 1
    half = sites(fit.x)[:4]
    pts = np.vstack((half,-half))
    atoms = [dict(el=el,xyz=rounded(p),xy=rounded(p[:2]),formal=None,partial=None,pairs=None)
             for el,p in zip(["Hg","O","O","N"]*2,pts)]
    links = [(0,4,"covalent",1)]
    for off in (0,4):
        links.extend([(off,off+1,"coordination",None),(off,off+2,"coordination",None),
                      (off+1,off+3,"delocalized",None),(off+2,off+3,"delocalized",None)])
    bonds=[dict(a=i,b=j,kind=kind,order=order,stereo="",length=round(math.dist(pts[i],pts[j]),5))
           for i,j,kind,order in links]
    return dict(id="samanta-2011-1",name="Mercurous nitrite",formula="Hg2(NO2)2",atoms=atoms,
                bonds=bonds,angle=dict(ids=[1,3,2],degrees=114.3),dipole=None,
                shape="Centrosymmetric unit fitted to reported X-ray distances and angles. Nitrite links show connectivity.",
                source="https://nopr.niscpr.res.in/handle/123456789/11011")


def generate():
    refs=read(SOURCES/"reference.json")
    pubs=read(SOURCES/"pubchem.json")
    original=list(read(DATA/"conformers.json").values())
    bycid={r["cid"]:r for r in pubs}
    records=[reference_mol(ref,original) for ref in refs.values()]
    for row in original+read(DATA/"ccd-geometries.json")+read(DATA/"g2-geometries.json"):
        if row["name"] in [r["name"] for r in refs.values()]:continue
        pc=bycid.get(row.get("cid"))
        charges={}
        if pc:
            if [a[0] for a in row["atoms"]] != pc["atoms"]["element"]:
                raise ValueError("Source atom identity/order mismatch: "+row["name"])
            charges={c["aid"]-1:c["value"] for c in pc["atoms"].get("charge",[])}
        try:
            mol=graph([a[0] for a in row["atoms"]],row["bonds"],charges,[a[1:] for a in row["atoms"]])
            source=("https://pubchem.ncbi.nlm.nih.gov/compound/"+str(row["cid"]) if "cid" in row else
                    "https://www.rcsb.org/ligand/"+row["component"] if "component" in row else
                    "https://ase-lib.org/ase/data.html")
            records.append(geometry(mol,row["name"],row["formula"],source,str(row.get("conformer") or row.get("component") or row["formula"])))
        except (ValueError,RuntimeError) as err: print(row["name"],err)
    existing={r["cid"] for r in original}
    for pc in pubs:
        if pc["cid"] in existing or any(r["name"].casefold()==pc["name"].casefold() for r in records):continue
        atoms=pc["atoms"]
        links=pc["bonds"]
        bonds=[(a-1,b-1,o) for a,b,o in zip(links.get("aid1",[]),links.get("aid2",[]),links.get("order",[]))]
        if pc["formula"] in ("CH3COONa","NaHCO3","NaNO2","NaOH"):
            charges={c["aid"]-1:c["value"] for c in atoms.get("charge",[])}
            na=atoms["element"].index(11)
            assert charges.get(na)==1
            indices=[i for i in range(len(atoms["aid"])) if i!=na]
            links=[(indices.index(i),indices.index(j),o) for i,j,o in bonds if na not in (i,j)]
            mol=graph([atoms["element"][i] for i in indices],links,{j:charges.get(i,0) for j,i in enumerate(indices)})
            salt=geometry(mol,pc["name"].title(),pc["formula"],"https://pubchem.ncbi.nlm.nih.gov/compound/"+str(pc["cid"]),"ions-"+str(pc["cid"]))
            salt["atoms"].append(dict(el="Na",xyz=[max(a["xyz"][0] for a in salt["atoms"])+3,0,0],
                                      xy=[max(a["xy"][0] for a in salt["atoms"])+1.5,0],formal=1,partial=None,pairs=0))
            salt["shape"]="Constituent ions · spacing between separate ions is illustrative"
            records.append(salt)
            continue
        if pc["formula"] in ("NH4OCN","C63H88CoN14O14P"):continue
        try:
            mol=graph(atoms["element"],bonds,{c["aid"]-1:c["value"] for c in atoms.get("charge",[])},pc.get("xyz"))
            records.append(geometry(mol,pc["name"].title(),pc["formula"],"https://pubchem.ncbi.nlm.nih.gov/compound/"+str(pc["cid"]),"cid-"+str(pc["cid"])))
        except (ValueError,RuntimeError,KeyError) as err: print(pc["name"],err)
    records.append(dict(id="halite-contact",name="Sodium chloride",formula="NaCl",source="https://unit.aist.go.jp/mmri/ja/organization/db-nomura/common/struc-coord/NaCl-c.html",
                        shape="Neighbouring ions in rock salt",dipole=None,angle=None,
                        atoms=[dict(el=s,xyz=[x,0,0],xy=[x,0],formal=q,partial=None,pairs=None) for s,x,q in [("Na",0,1),("Cl",2.82,-1)]],
                        bonds=[dict(a=0,b=1,order=1,kind="ionic",stereo="",length=2.82)]))
    nist=read(SOURCES/"methylmagnesium.json")
    mg=graph([6,12,35,1,1,1],[(0,1,1),(1,2,1),(0,3,1),(0,4,1),(0,5,1)],{},nist["xyz"])
    monomer=geometry(mg,"Methylmagnesium bromide","CH3MgBr",nist["source"],"nist-75161-mp2")
    monomer["shape"]="Isolated gas-phase monomer · calculated MP2/6-31G** geometry"
    records.append(monomer)
    vitamin=read(SOURCES/"cyanocobalamin.json")
    molecule=Chem.MolFromSmiles(vitamin["smiles"])
    conf=Chem.Conformer(molecule.GetNumAtoms())
    assert molecule.GetNumAtoms()==len(vitamin["heavyCoordinates"])==len(set(vitamin["ccdAtoms"]))
    for i,p in enumerate(vitamin["heavyCoordinates"]):conf.SetAtomPosition(i,p)
    molecule.AddConformer(conf)
    molecule=Chem.AddHs(molecule,addCoords=True)
    chiral=[a.GetChiralTag() for a in molecule.GetAtoms()]
    Chem.AssignStereochemistryFrom3D(molecule)
    assert all(t==Chem.ChiralType.CHI_UNSPECIFIED or a.GetChiralTag()==t for a,t in zip(molecule.GetAtoms(),chiral))
    item=geometry(molecule,"Vitamin B12","C63H88CoN14O14P",vitamin["coordinateSource"],vitamin["pdb"]+"-CNC-"+vitamin["site"])
    item["shape"]="Cyanocobalamin · PDB "+vitamin["pdb"]+" ligand "+vitamin["site"]+" · ChEBI 17439 graph with modelled hydrogens"
    records.append(item)
    records.append(mercurous_nitrite())
    ions={r["formula"]:r for r in records}
    if "OCN-" in ions:
        import copy
        ammonium=copy.deepcopy(ions["NH4+"])
        cyanate=copy.deepcopy(ions["OCN-"])
        offset=len(ammonium["atoms"])
        for a in cyanate["atoms"]:
            a["xyz"][0]+=4
            a["xy"][0]+=3
        ammonium.update(name="Ammonium cyanate",formula="NH4OCN",id="ammonium-cyanate",
                        shape="Ammonium and cyanate ions · illustrative spacing",
                        source=cyanate["source"],atoms=ammonium["atoms"]+cyanate["atoms"],
                        bonds=ammonium["bonds"]+[dict(b,a=b["a"]+offset,b=b["b"]+offset) for b in cyanate["bonds"]])
        records.append(ammonium)
    crystals=read(SOURCES/"crystals.json")
    for formula,name in [("LiCoO2","Lithium cobalt oxide"),("LiTiS2","Lithium titanium sulfide"),("TiS2","Titanium disulfide"),("HgO","Mercury(II) oxide")]:
        if formula not in crystals:continue
        cif=crystals[formula]
        atoms=[dict(el=s,xyz=p,xy=rounded([p[0]+.41*p[2],-p[1]+.31*p[2]]),formal=None,partial=None,pairs=None) for s,p in zip(cif["symbols"],cif["sites"])]
        bonds=[]
        cell=np.array(cif["cell"])
        corners=[sum((cell[j] for j in range(3) if i & 1<<j),start=np.zeros(3)) for i in range(8)]
        edges=[[rounded(p),rounded(corners[i|bit])] for i,p in enumerate(corners) for bit in (1,2,4) if not i&bit]
        shape=cif["symmetry"]+" crystal unit cell"
        if formula=="HgO":
            hg=next(a for a in atoms if a["el"]=="Hg")
            sites=[np.array(a["xyz"])+np.array([i,j,k])@cell for a in atoms if a["el"]=="O" for i in (-1,0,1) for j in (-1,0,1) for k in (-1,0,1)]
            length=min(float(np.linalg.norm(p-hg["xyz"])) for p in sites)
            atoms=[dict(el=el,xyz=[x,0,0],xy=[x,0],formal=None,partial=None,pairs=None) for el,x in [("Hg",0),("O",length)]]
            bonds=[dict(a=0,b=1,kind="contact",order=1,stereo="",length=round(length,5))]
            edges=[]
            shape="Nearest Hg–O contact in crystalline mercury(II) oxide"
        units=1 if formula=="HgO" else cif["symbols"].count("Ti" if "Ti" in formula else "Co")
        records.append(dict(id="cod-"+cif["id"],source="https://www.crystallography.net/cod/"+cif["id"]+".html",name=name,formula=formula,shape=shape,units=units,angle=None,dipole=None,atoms=atoms,bonds=bonds,edges=edges))
    save("viewer-structures.json",records)
    forms={}
    configurations=read(SOURCES/"orbitals.json")
    shell_core=next(e["shells"] for e in read(DATA/"elements.json") if e["symbol"]=="Rn")
    for e in read(DATA/"elements.json"):
        z=e["number"]
        symbol=e["symbol"]
        state=reference_states[z] if z<len(reference_states) else None
        measured=vdw_radii[z] if z<len(vdw_radii) else math.nan
        item=dict(covalent=round(float(covalent_radii[z]),3) if z<=96 else None,
                  vdw=float(measured) if np.isfinite(measured) else (e["radius"]/100 if e["radius"] else None),
                  form=None)
        if symbol in ('H','N','O','F','Cl','Br','I'):
            item["form"]={"molecule":symbol+'2'}
        elif symbol in ('He','Ne','Ar','Kr','Xe','Rn'):
            item["form"]={"monatomic":True}
        elif state and e["state"]=="Solid" and state["symmetry"] in ('fcc','bcc','hcp','sc','diamond') and symbol!="C":
            sym=state["symmetry"]
            cell=bulk(symbol,crystalstructure=sym,a=state["a"],covera=state.get("c/a"),cubic=sym in ('bcc','fcc','diamond'))
            item["form"]=dict(symmetry=sym,cell=[rounded(v) for v in cell.cell],sites=[rounded(v) for v in cell.positions])
        if symbol=="C":
            from ase import Atoms
            graphite=Atoms("C4",scaled_positions=[(0,0,0),(1/3,2/3,0),(0,0,.5),(2/3,1/3,.5)],cell=[2.461,2.461,6.708,90,90,120])
            item["form"]=dict(symmetry="hexagonal graphite",cell=[rounded(v) for v in graphite.cell],sites=[rounded(v) for v in graphite.positions],
                              source="https://onlinelibrary.wiley.com/iucr/itc/Cb/ch4o4v0001/table4o4o2o1/")
        if symbol in configurations:
            cfg=configurations[symbol]
            assert cfg.startswith("[Rn]")
            shells=list(shell_core)+[0]
            for n,count in re.findall(r"(\d)[spdf](\d+)",cfg):
                shells[int(n)-1]+=int(count)
            assert sum(shells)==z
            item.update(shells=shells,shellNote="PubChem reference configuration "+cfg+". Heavy-element configurations can be model-dependent.")
        if symbol in ("Pm","Cm","Bk","Cf","Es"):
            from ase import Atoms
            source="https://escholarship.org/content/qt98q8p9cg/qt98q8p9cg.pdf"
            if symbol=="Es":
                example=bulk(symbol,crystalstructure="fcc",a=5.75,cubic=True)
                symmetry="fcc"
            else:
                lengths={"Pm":(3.65,11.65),"Cm":(3.496,11.331),"Bk":(3.416,11.069),"Cf":(3.39,11.01)}
                a,c=lengths[symbol]
                if symbol=="Pm":source="https://doi.org/10.1016/0022-5088(71)90101-9"
                example=Atoms([symbol]*4,scaled_positions=[(0,0,0),(1/3,2/3,.25),(0,0,.5),(2/3,1/3,.75)],cell=[a,a,c,90,90,120])
                symmetry="Double hexagonal close-packed"
            item["form"]=dict(symmetry=symmetry,cell=[rounded(v) for v in example.cell],sites=[rounded(v) for v in example.positions],source=source)
        if symbol in crystals:
            cif=crystals[symbol]
            assert set(cif["symbols"])=={symbol}
            item["form"]=dict(symmetry=cif["symmetry"],cell=cif["cell"],sites=cif["sites"],source="https://www.crystallography.net/cod/"+cif["id"]+".html")
            if "occupancies" in cif:item["form"]["occupancies"]=cif["occupancies"]
        if item['form'] and 'cell' in item['form']:
            include_boundary_sites(item['form'])
        forms[symbol]=item
    save("viewer-elements.json",forms)
    print(f"{len(records)} structures, {len(forms)} element records")


if __name__ == "__main__":
    import subprocess
    generate()
    # Match the repository's committed JSON formatting on every regeneration.
    subprocess.run(["node", str(ROOT / "node_modules/prettier/bin/prettier.cjs"),
                    "--write", str(DATA / "viewer-structures.json"), str(DATA / "viewer-elements.json")],
                   cwd=ROOT, check=True)
