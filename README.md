# Faber — WEB-03: Zero-Lag Multiplayer Creative Studio

Faber addresses WEB-03 by keeping a collaborative design canvas responsive and usable while teams work together online or offline. The deployed judging app is [faber-hzp9.onrender.com](https://faber-hzp9.onrender.com/).

## WEB-03 feature checklist

- [x] Real-time collaborative canvas with Yjs, WebSocket sync, and live cursors.
- [x] Offline-first editing persisted in IndexedDB, with an Offline/Online toggle and merge on reconnect.
- [x] Concurrent text merging through Y.Text and a visible notice when concurrent position edits conflict.
- [x] Per-user undo/redo using Yjs `trackedOrigins: ['local']`.
- [x] Frames, rectangles, ellipses, lines, text, sticky notes, image layers, and reorderable/hideable/lockable layers.
- [x] PNG export, shareable board links, and an AI design review panel.
- [x] Client-side image upload compression: longest edge at most 800 px, JPEG quality 0.7, input maximum 5 MB, output maximum 300 KB.

## Five-minute demo

1. **0:00–0:30 — Open the demo board.** Visit the deployed URL and choose the **Mobile App Design** demo board from the home screen.
2. **0:30–1:15 — Build and edit.** Add a frame, rectangle, text, and sticky note. Select a layer, edit its text, and move it with the mouse or arrow keys.
3. **1:15–2:00 — Show collaboration.** Open the same board in a second browser. Move the pointer and edit a shape; show the remote cursor and live update.
4. **2:00–3:15 — Show offline merge.** Toggle both tabs offline. Edit the same sticky note and move the same frame differently in each tab. Reconnect and show merged text plus the position conflict notice.
5. **3:15–4:00 — Show per-user undo.** In one tab, undo its latest local edit and show the other person's change remains.
6. **4:00–4:35 — Add an image.** Click **Image**, choose a PNG or photo, and show it in the canvas and Layers panel.
7. **4:35–5:00 — Finish the handoff.** Export PNG, copy the board link with **Share**, and open **Review design** to show the board assessment.

## Run locally

Node.js 22 or newer is recommended. Dependencies are already described in `package.json` and `package-lock.json`.

```sh
npm run dev
```

To run the offline-safe unit tests and production build:

```sh
npm test
npm run build
```

The tests use Node's built-in test runner so they run without fetching packages. For server-backed WebSocket collaboration and AI routes, build and start the Node service:

```sh
npm run build
mkdir -p server/public && cp -r dist/* server/public/
npm start
```

Set `GEMINI_API_KEY` as a server-side secret to enable the Gemini design review endpoints. Never put this key in a `VITE_*` variable.

## Architecture notes

- Canvas 2D rendering uses requestAnimationFrame, device pixel ratio capped at 2, and viewport culling.
- Shapes are stored as nested Y.Maps with a Y.Array for z-order. IndexedDB provides local persistence; the WebSocket provider synchronizes a room and shares cursor awareness.
- Yjs undo tracks local transactions separately from remote changes. Concurrent text is stored in Y.Text; offline frame position conflicts are surfaced in the editor.
- The Render service hosts the app and WebSocket endpoint. Board data is persisted client-side in IndexedDB; the server's Yjs rooms are in memory, so the service is configured as a single instance.

## Security and privacy

The app does not require an account. Board data is stored in the browser and synchronized through the configured WebSocket service. AI review is optional and sends structured shape properties, not canvas screenshots, to the server endpoint. The Gemini key remains server-side.
