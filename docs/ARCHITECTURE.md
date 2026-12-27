# Architecture

Next.js, strict TypeScript, React, Dexie over IndexedDB. No server code and no outside request at run time.

- **One record, many views.** `items` holds every entry. Week, day, month and reports are projections.
- **One write path.** `commit()` in `src/lib/db.ts` applies a batch atomically, stamps a revision and stores before/after images. Undo, history and stale-preview protection come from it.
- **Schema.** `TABLES` and the types in `src/lib/db.ts`, version 1. To change it, add `this.version(2).stores(...).upgrade(...)` and keep version 1.
- **Notebooks** are separate databases named `planner-<id>`. Preferences are in localStorage under `planner:settings`.
- **Ink and stickers** store a position relative to a `data-region`, so they follow it between layouts.
- **Imports** are kept whole in `imports`. Later edits never change them.

## Deviations from the brief

- Plain CSS variables in place of Tailwind: themes change per page at run time.
- Hash routes on one page, so one cached shell opens every page offline.
- Supabase, AI, OCR and calendar adapters are not present. Empty adapters would look like working ones.
- Restoring a backup in merge mode keeps the copy edited last. It does not show conflicts.
