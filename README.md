# Faber

Faber is an offline-first, real-time collaborative creative studio built for the Clash of Commits hackathon problem **WEB-03: “Zero-Lag Multiplayer Creative Studio.”** It focuses on an immediately usable design board: a seeded mobile app concept, direct canvas editing, local persistence, and shared live presence.

## Run locally

Requires Node.js 22 or newer.

```sh
npm install
npm run dev
```

Open the Vite URL in a browser. The editor works without a server or AI key. For same-server WebSocket collaboration and AI routes, build and start the Node service:

```sh
npm run build
mkdir -p server/public && cp -r dist/* server/public/
npm start
```

Set `GEMINI_API_KEY` in the server environment to enable the Gemini 2.5 Flash endpoints. The key is read only by the server and must never be placed in a `VITE_*` variable.

## How it works

- A single Canvas 2D surface renders shapes with requestAnimationFrame, device pixel ratio capped at 2, and viewport culling. The canvas supports selection, dragging, drawing rectangles, ellipses, lines, frames, sticky notes and text; Ctrl/Command + wheel zooms around the pointer, and Space + drag pans.
- The board seeds four editable phone frames (Home, Login, Feed, Profile) and two feedback notes. Layers and the properties inspector edit the shared shape model. Export PNG downloads a board image.
- Shapes are stored as one nested `Y.Map` per shape, with an ordered `Y.Array` for z-order. IndexedDB persistence is initialized before the WebSocket provider; the board seeds after a provider sync or after an offline fallback delay. Awareness carries cursors, and each browser has its own Yjs undo manager.
- The server uses one Express/HTTP process for static files, `/health`, `/api/ai/*`, and the Yjs WebSocket endpoint. The Gemini endpoints accept structured shape data rather than board pixels. They are disabled with HTTP 503 when `GEMINI_API_KEY` is absent.

## Deploy

The Dockerfile builds the Vite app and copies it into the Node server image. For Google Cloud Run:

```sh
gcloud run deploy faber --source . --region us-central1 --allow-unauthenticated --port 8080 --timeout 3600 --session-affinity --max-instances 1 --concurrency 1000 --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```

The repository also includes `render.yaml` as a Render fallback. Set `GEMINI_API_KEY` as a secret in the chosen hosting service.

## Current scope and limitations

This implementation is the P0 editor foundation. The text tool creates canvas text, but DOM-based inline editing, robust resize/rotate handles, nested frame clipping and moving frame children together, and compressed image upload remain to be completed. The initial collaboration path supports shared shapes and cursor presence; verify sync with two clients on the actual hosting environment before relying on it for a live demo. The server keeps Yjs rooms in memory, so deploy with a single instance; IndexedDB is the client-side recovery path. There is no authentication or server-side durable database. The AI endpoints are optional and require an operator-provided Gemini key.
