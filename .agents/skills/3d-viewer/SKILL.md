---
name: 3d-viewer
description: Extend ChemistrySonify Create model geometry, orbit controls and accessible rendering.
---

Resolve the selected species and its charge before choosing a structure. For molecules, record the PubChem CID, conformer identifier, coordinates, units and bond orders from the same 3D record. A formula can have multiple isomers. Name the displayed example. Preserve unknown structures and distinguish ionic solids from isolated molecules.

Use neutral-element identities and reported shell counts from the bundled element catalog for the atom schematic. Label the shell positions and display radii as illustrative. Do not infer shell populations when absent.

Keep geometry conversion in framework-free TypeScript and load the shared Three.js scene when Create opens 3D or the Home water exhibit enters the viewport. Share the model with the canvas fallback. Dispose replaced meshes and render on demand. Provide drag and touch rotation, keyboard-operable rotation, elevation and zoom, a reset, a text equivalent and a source link. Use both theme palettes and disable idle motion under reduced motion. Home stops its slow rotation on first interaction and preserves native page scrolling.

Test a molecule, an element, an unavailable structure, formula changes, fallback drawing, and restore controls. Verify the initial HTML displays without Three.js and a second open reuses the first import.
