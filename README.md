# BDG Anniversary Experience Client

React + Vite frontend application. This app has its own dependencies and lockfile and is installed independently from `server/`.

## Requirements

- Node.js 22.12+
- npm 10+

## Setup and development

```bash
npm install
cp .env.example .env
npm run dev
```

Vite starts at `http://localhost:5173`. Start the backend separately from `../server` on port 5000. The Vite config proxies `/api` and `/socket.io` (including WebSocket upgrades) to `http://localhost:5000`.

## Environment

- `VITE_API_BASE_URL`: API path, default `/api`.
- `VITE_SOCKET_URL`: optional Socket.IO origin. Leave empty to connect to the current origin through the Vite proxy in development.

Only `VITE_` variables are exposed to browser code. Never place server secrets in this file.

## Commands

```bash
npm run dev
npm run build
npm run preview
```

The shared Axios client is in `src/services/apiClient.js`; the Socket.IO connector is in `src/services/socketClient.js`.

Admin invitation and participant management are available after staff login.
Public RSVP links use `/invite/:token`; each RSVP response provides individual
`/ticket/:token` pages with a downloadable QR. Keep ticket links private. The
seafood selection UI uses the catalog served by the backend; character artwork
can be supplied later without changing the selection flow.

Each successful RSVP also returns a private participant profile link at
`/participant/:token`. Participants can use it to upload, preview, replace, or
remove a photo after explicitly accepting the event-use consent. The profile
link acts as a bearer credential; share it only with its participant. Photo
access URLs expire and are issued by the backend.

## Staff check-in

Check-in Operators and Admins can open `/checkin` to scan ticket QR codes from
a smartphone browser. Camera permission is requested only after the operator
presses **Nyalakan kamera**; the scanner prefers the rear camera and stops
after one QR read. The backend validates the token and shows a participant
preview before the operator confirms attendance. If camera access fails, use
the manual name/code search on the same page. Camera access in deployment
requires HTTPS; browser-recognized localhost works for development. Admins can
view persisted attendance statistics and filter participants at
`/checkin/admin`.

## Seafood Hunter proof of concept

The standalone browser prototype is available at `/games/seafood-hunter` (and
from the Game Operator dashboard). Use HTTPS on a phone so the browser can ask
for camera and motion permission. It prefers the rear camera; if camera access
is unavailable, the locally rendered underwater background and touch aiming
remain playable. Camera footage stays in the browser and is never uploaded.
The five seafood illustrations, score values, and 90-second timer are temporary
POC content. Scores are local to the current page and are not saved or sent to
the server. Stop/restart the camera from the game controls; leaving the route
also stops its stream.
