# IoThings client

The `client` module is the shared web and desktop UI. It uses React 19,
TypeScript, Vite, Tailwind CSS, Recharts, and Tauri v2. The browser build and
desktop shell use the same application code.

## Contents

- [Responsibilities](#responsibilities)
- [Structure](#structure)
- [Routes](#routes)
- [Data flow](#data-flow)
- [Development commands](#development-commands)
- [Container runtime](#container-runtime)
- [Desktop builds](#desktop-builds)
- [Conventions](#conventions)

## Responsibilities

- Public landing page, signup, login, OAuth, and password reset screens.
- HTTP-only session restoration and authenticated route guards.
- Live telemetry, analytics, alerts, cluster, database tooling, and governance.
- REST requests plus the `/ws/telemetry` WebSocket stream.
- Responsive sidebar navigation and light/dark themes.
- Tauri development and platform-aware release packaging.

## Structure

```text
src/
├── components/              Shared branding, layout, effects, and UI primitives
├── features/auth/           Authentication pages and API helpers
├── features/dashboard/      Dashboard shell, hook, pages, and data UI
├── features/landing/        Public landing page
├── hooks/                   Authentication and theme state
├── lib/                     API client and utility functions
├── routes/                  Router and authentication guards
├── styles/                  Tailwind theme tokens and global styles
└── types/                   Shared client types
src-tauri/                   Tauri configuration, capabilities, icons, and Rust shell
scripts/build-desktop.mjs    Platform-aware Tauri bundling helper
```

## Routes

| Route                   | Access        | Description                 |
| ----------------------- | ------------- | --------------------------- |
| `/`                     | Public        | Product landing page        |
| `/login`                | Guest         | Password or OAuth sign-in   |
| `/signup`               | Guest         | Account creation            |
| `/forgot-password`      | Public        | Request a reset link        |
| `/reset-password`       | Public        | Consume a reset token       |
| `/dashboard`            | Authenticated | Live overview               |
| `/dashboard/analytics`  | Authenticated | Cross-sensor analytics      |
| `/dashboard/sensors`    | Authenticated | Sensor table and timeline   |
| `/dashboard/alerts`     | Authenticated | Alert history and severity  |
| `/dashboard/cluster`    | Authenticated | Replica-set diagnostics     |
| `/dashboard/scripts`    | Authenticated | MongoDB query tooling       |
| `/dashboard/governance` | Authenticated | Export and erasure controls |

## Data flow

`useIoThings` loads telemetry, analytics, alerts, and cluster data in parallel.
It refreshes REST data every five seconds and opens a WebSocket for
`TELEMETRY_UPDATE` and `CRITICAL_ALERT` messages. It also exposes per-sensor
timeline queries, device-control messages, GDPR export, and erasure actions.

Configure the API origin with:

```dotenv
VITE_API_URL=http://localhost:3001
```

The same value is used to derive the WebSocket origin. When the API is
unavailable, the UI retains its loading/offline states instead of crashing.

## Development commands

```bash
bun install
bun run dev
bun run build # TypeScript project build and production Vite bundle
bun run preview # Preview the production bundle on port 5173
bun run lint # ESLint
bun run format # Apply Prettier formatting
bun run format:check # Check formatting without changing files
```

## Container runtime

The production web image is built with `client/Dockerfile`. It compiles the
Vite application in Bun and serves the generated `dist/` directory from Nginx:

```bash
docker compose up -d --build client
```

`VITE_API_URL` is a build argument because Vite embeds public environment values
in the browser bundle. For the default local stack, the browser-facing value is
`http://localhost:3001`, even though the client container reaches other
services through the Compose network.

## Desktop builds

```bash
bun run desktop:dev
bun run desktop:build
```

`desktop:build` chooses bundles for the current platform:

| Platform | Output                         |
| -------- | ------------------------------ |
| Linux    | Executable, `.deb`, and `.rpm` |
| macOS    | `.dmg`                         |
| Windows  | `.msi` and NSIS installer      |
| Other    | Host executable only           |

The raw Linux executable is written to `src-tauri/target/release/app`;
packages are placed below `src-tauri/target/release/bundle/`. Rust and the
platform's Tauri prerequisites must be installed first.

## Conventions

- Four-space indentation, spaces instead of tabs, and semicolons are enforced.
- The `@/` alias resolves to the `src/` directory in TypeScript and Vite.
- Reusable primitives belong in `src/components/ui`.
- Dashboard-specific components belong in
  `src/features/dashboard/components`.
- Keep API and WebSocket orchestration in hooks or `src/lib`; pages should
  concentrate on composition and interaction.
