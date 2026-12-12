---
name: scientists-data
description: Audit, normalize and status-tag ChemistrySonify scientist items and their shared playable records.
---

Use docs/scientists-source.md as the sole scientist source. Keep each raw row and original wording. Derive eras from birth years and use the owner field mapping. Run npm run build:scientists to regenerate the records and DATA_REVIEW.md. Mark unresolved items read only and retain the owner’s decision flags. Run parser, catalog and browser checks after changes.
