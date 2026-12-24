# Kinship — Family Tree

**Try it live at [amirhallaji.com/ancestor](https://amirhallaji.com/ancestor).**

A quiet, warm place to keep your family tree. Add people, link parents, spouses and children, attach photos, and watch the branches grow.

Build the tree of your own family — every grandparent, cousin and great-aunt — and keep it privately in your browser, ready to print or share. Start with the sample family, then clear it and begin with a single name.

## Run it

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

```bash
npm run build     # production build into dist/
npm run preview   # preview the production build
npm run lint      # oxlint
```

## What it does

- **Interactive tree canvas** — people appear as photo cards laid out by generation. Drag to pan, scroll / pinch to zoom, use the +, − and fit buttons, and click a person to open their profile.
- **Add, edit, remove** — add anyone from the header, edit details from the card pencil or the profile drawer, and remove a person with a confirmation that explains which links will be cleared.
- **Relationships** — each person can have parents (up to two), spouses or partners, and children. Links are two-way and kept in sync automatically; siblings and grandparents are derived from shared parents. Unlink from the profile drawer. A loop guard prevents someone from becoming their own ancestor.
- **Photos** — upload a portrait (resized in the browser) or generate a soft illustrated portrait if you don't have one.
- **Details** — first and last name, gender, date of birth, date of passing, birthplace, occupation and a short story.
- **Search** — search by name, place, occupation, dates or story text; matches are highlighted on the tree.
- **Export** — open the export dialog from the header to save the tree as a full-quality PNG, scalable SVG, print-ready PDF, JPEG or WebP, with 1×–4× resolution, image quality, a warm-paper or transparent background, and an optional family-name heading. Export the whole tree to a JSON backup (photos included) and import it back; import validates and normalizes the file.
- **Sample family** — a 14-person Whitmore family is loaded on first visit so the tree is never blank. A notice makes it clear this is a sample, with one click to clear it and start your own tree.

## Storage

Everything (including photos, stored as compressed data URLs) is kept privately in your browser via IndexedDB. Nothing leaves your machine. Clearing browser site data will erase the tree, so use **Export** to keep a backup.

## Project layout

```
src/
  App.jsx                 app shell, state, search, import/export, toasts
  index.css               all styling (warm editorial theme, responsive)
  components/
    FamilyTree.jsx        pan/zoom canvas, edges, cards, controls
    PersonDetail.jsx      profile drawer with facts, story, relations
    PersonForm.jsx        add/edit modal with photo picker and relation pickers
    ExportDialog.jsx      format, resolution, quality and background export options
    ConfirmDialog.jsx     confirmations for delete / unlink / import / clear
  data/sample.js          sample family and empty state
  lib/
    layout.js             generation-aware tree layout engine
    export.js             standalone SVG / raster / PDF export engine
    treeOps.js            add / update / delete / unlink with validation
    db.js                 IndexedDB load/save, import normalization
    format.js             names, dates, lifespans, relationship labels
    portraits.js          generated illustrated portraits
```

## Tech

React 19 + Vite, `idb` for IndexedDB, `lucide-react` for icons, and locally bundled Fraunces + DM Sans fonts. No backend, no network calls at runtime.

## License

Released under the [MIT License](LICENSE). You're free to use, modify and share it.
