# FrameCut

A **100% client-side HTMX image resizer, cropper, and aspect-ratio studio** built with TypeScript, `OffscreenCanvas` Web Workers, and lazy-loaded WebAssembly AVIF encoding.

Images are decoded, cropped, transformed, resized, and exported entirely on the visitor's device — **zero server uploads, zero backend compute, and full offline capability**.

**Live Demo:** https://framecut-uaev.netlify.app

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/puruhitaaa/framecut)

---

## Screenshots

### Dropzone (Click, Drag & Drop, or Paste)
![FrameCut dropzone allowing click-anywhere upload, drag-and-drop, and clipboard paste](./docs/screenshots/dropzone.png)

### Interactive Crop, Aspect Ratio & Export Workspace
![FrameCut editor workspace showing the interactive crop box, rule-of-thirds grid, transform toolbar, fit mode controls, and live WebP preview](./docs/screenshots/editor-workspace.png)

---

## Features

- **100% On-Device Processing**: Uses `createImageBitmap()` (with automatic EXIF orientation normalization) and `OffscreenCanvas` inside a dedicated Web Worker (`src/worker/image-worker.ts`) with latest-wins cancellation so rapid slider/handle drags stay smooth.
- **Interactive Visual Cropper**:
  - Click-and-drag move plus 8 resize handles (`nw`, `n`, `ne`, `e`, `se`, `s`, `sw`, `w`).
  - Toggleable rule-of-thirds composition grid.
  - Keyboard nudging (`Arrow*` for 1 px steps, `Shift + Arrow*` for 10 px steps, `+`/`-` to scale).
  - Bi-directionally synced `X`, `Y`, `Width`, and `Height` pixel inputs.
- **Aspect Ratio Controls**:
  - Built-in presets: `Free`, `Original`, `1:1`, `4:3`, `3:2`, `16:9`, `9:16`, `4:5`, `21:9`, and `Custom W:H` with one-click `Swap W↔H`.
  - One-click **Match crop box to output ratio** action.
- **Resize Presets & Aspect Fit Modes**:
  - Social, web, and icon dimension presets (Instagram Square/Portrait, Story/Reels, X Header, LinkedIn Banner, Open Graph `1200×630`, YouTube Thumbnail `1280×720`, Full HD, 4K UHD, Avatar, App Icon) plus quick percentage scaling (`25%`, `50%`, `75%`, `100%`, `200%`).
  - Lockable `Output Width × Height` inputs (`1–8192 px`).
  - Three strategies when crop and output aspect ratios differ:
    - **Cover / Crop**: Fills target dimensions and trims overflow using a 9-point alignment anchor (`center`, `north`, `south`, `east`, `west`, corners).
    - **Contain / Pad**: Fits the entire crop inside target dimensions with a custom hex background color or transparent padding.
    - **Stretch**: Maps the crop directly to target width and height.
- **Quick Transforms**: 90° clockwise/counter-clockwise rotation, horizontal/vertical flips, `Reset Crop`, and `Reset All`.
- **Modern Format Export**:
  - **WebP**, **JPEG**, **PNG** (lossless), and **AVIF** (uses native browser encoding when available, falling back automatically to lazy-loaded `@jsquash/avif` WASM in the worker).
  - Live output preview thumbnail, dimensions, aspect ratio badge, exact byte size + percentage savings vs. original, and instant `blob:` download.
- **Accessible & Theme-Adaptive UI**: Automatic light/dark `color-scheme` support, semantic `<fieldset>` controls, ARIA toolbar keyboard navigation, and screen-reader status announcements.

---

## How HTMX Works Without a Backend Server

FrameCut keeps a clean declarative HTMX architecture (`hx-post="/local/..."`, `hx-target`, `hx-swap`, `hx-swap-oob`) with zero network traffic:

1. `src/htmx/local-transport.ts` listens for `htmx:beforeRequest` on `/local/*` routes and cancels the default XHR request.
2. `src/htmx/router.ts` dispatches the `FormData` payload to the matching route handler (`/local/upload`, `/local/aspect`, `/local/transform`, `/local/preset`, `/local/preview`, `/local/new`).
3. Heavy pixel work executes inside the `OffscreenCanvas` Web Worker (`src/worker/image-worker.ts`).
4. Safe HTML fragments (`src/lib/html.ts` + `src/views/*.ts`) are passed directly back into `htmx.swap()` to update the DOM and out-of-band status regions.

---

## Getting Started

### Prerequisites
- [Bun](https://bun.sh/) `1.4+`

### Install & Run Locally

```bash
bun install
bun run dev
```

Open `http://localhost:3000` (override with `PORT=3456 bun run dev`). Edits to `src/`, `public/`, or `index.html` automatically rebuild `dist/`.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `bun run dev` | Build `dist/`, watch for changes, and serve locally via `Bun.serve` |
| `bun run build` | Build the self-contained static site into `dist/` |
| `bun run typecheck` | Run `@tsc-rs/typescript` (`tsc --noEmit`) across `src/`, `scripts/`, and `tests/` |
| `bun test` | Run the unit and local-router integration test suite (`tests/*.test.ts`) |

---

## Project Structure

```text
framecut/
├── index.html                    # App shell with adaptive color-scheme meta and HTMX entry
├── netlify.toml                  # Static build configuration and asset/WASM headers
├── package.json                  # Bun scripts, htmx.org, @jsquash/avif, @tsc-rs/typescript
├── public/css/app.css            # Light/dark tokens, workbench grid, accessible form & toolbar styles
├── scripts/
│   ├── build.ts                  # Bundles browser app, Web Worker, HTMX, CSS, and AVIF WASM into dist/
│   └── dev.ts                    # Local file watcher + static dev server
├── src/
│   ├── main.ts                   # Client bootstrapper
│   ├── types.ts                  # Shared EditState, ClientSession, and ImageEngine types
│   ├── engine/
│   │   ├── client.ts             # Latest-wins Web Worker RPC client
│   │   ├── session.ts            # Active session & blob URL lifecycle manager
│   │   └── worker-protocol.ts    # Typed worker request/reply discriminated unions
│   ├── htmx/
│   │   ├── local-transport.ts    # Intercepts /local/* HTMX requests and invokes htmx.swap()
│   │   └── router.ts             # Local hypermedia route handlers
│   ├── lib/
│   │   ├── geometry.ts           # Aspect ratio math, crop clamping, fit draw geometry, formatting
│   │   ├── html.ts               # Auto-escaping tagged html`` template helper
│   │   ├── presets.ts            # Aspect, social/device, scale, fit, and format catalogs
│   │   └── validation.ts         # FormData coercion and bounds validation
│   ├── ui/
│   │   ├── cropper.ts            # Pointer & keyboard interactive crop overlay controller
│   │   ├── interactions.ts       # Dropzone, clipboard paste, live form states, validation UX
│   │   └── toolbar.ts            # Toolbar roving-tabindex & hint-popover progressive upgrades
│   ├── views/
│   │   ├── dropzone.ts           # Clickable dotted upload card
│   │   ├── workspace.ts          # Top file bar + stage/inspector shell
│   │   ├── stage-canvas.ts       # Transform toolbar + interactive crop stage
│   │   ├── inspector.ts          # Aspect, crop, resize/fit, and format/quality form
│   │   └── preview-card.ts       # Output thumbnail, telemetry, download link, OOB live status
│   └── worker/
│       └── image-worker.ts       # OffscreenCanvas pipeline + lazy @jsquash/avif WASM encoder
└── tests/
    ├── geometry.test.ts          # Geometry, clamping, fit modes, and formatting tests
    ├── router.test.ts            # End-to-end local HTMX route & XSS escaping tests
    └── validation.test.ts        # FormData parsing and validation tests
```

---

## Deploying to Netlify

`netlify.toml` at the repository root is preconfigured to build and publish the static `dist/` directory:

```toml
[build]
  command = "bun run build"
  publish = "dist"

[build.environment]
  BUN_VERSION = "1.4.4"
```

Because FrameCut compiles to pure static files (`index.html`, JS bundles, CSS, and `.wasm`), it can also be hosted on any static host (GitHub Pages, Cloudflare Pages, Vercel, or any web server).
