# renderer

Next.js frontend for g-clicker. Runs inside Electron via a static export — it is **not** a web app and should not be deployed to Vercel or any server.

---

## Structure

```
renderer/
└── src/
    ├── app/
    │   ├── layout.tsx          Root layout — TitleBar, Sidebar, GlobalHotkeyHandler
    │   ├── page.tsx            Dashboard (create/arm/stop/delete projects)
    │   ├── flow/page.tsx       Flow Editor (only reachable via ?project=<id>)
    │   ├── scripts/page.tsx    Script Library (export / import / duplicate)
    │   └── settings/page.tsx  Settings (Python path, scan interval, hotkeys)
    ├── components/
    │   ├── flow/               Node cards + config panels + FlowCanvas
    │   ├── layout/             TitleBar, Sidebar, GlobalHotkeyHandler
    │   └── ui/                 Button, Input, Badge (shadcn primitives)
    └── types/
        ├── index.ts            Shared domain types
        └── electron.d.ts       window.gclicker TypeScript declaration
```

---

## Development

Run from the project root — do **not** run `npm run dev` inside this directory.

```bash
# from g-clicker/ root
npm run dev
```

The root dev script starts Next.js, the TypeScript watcher, and Electron concurrently.

If you need to run the renderer alone (browser-only, no Electron APIs):

```bash
cd renderer
npm run dev
# open http://localhost:3000
```

Note: `window.gclicker` is undefined in the browser — any IPC-dependent UI will fall back gracefully (most panels check `isElectron` before calling APIs).

---

## Build

```bash
# from root
npm run build
```

Runs `next build` with `ELECTRON_BUILD=1` (sets `output: 'export'` in `next.config`). Output goes to `renderer/out/`, which Electron loads in production.

---

## Key conventions

- All IPC calls go through `window.gclicker` (see `electron.d.ts` for the full API surface)
- The Flow Editor is **only** reachable as `/flow?project=<uuid>` — navigating to `/flow` without a project ID shows a "no project selected" placeholder
- Auto-save in `FlowCanvas.tsx` is debounced 1 s; `latestNodes/Edges` refs are updated synchronously inside the React state updaters to avoid stale reads on the timeout
- Global hotkey handling lives in `GlobalHotkeyHandler.tsx` (mounted in layout) — not in any individual page component
