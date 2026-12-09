# Desktop build configuration

## Goal

The project builds a native Tauri application with one command. The build
detects the operating system of the machine on which it is run, builds the
Vite frontend, compiles the Rust application, and creates the native desktop
packages selected for that operating system.

```bash
bun run desktop:build
```

This is a host-native build: run the command on Linux for Linux packages, on
macOS for macOS packages, and on Windows for Windows packages. It is not a
cross-compilation command.

## Package scripts

The following scripts were added to `package.json`:

| Script          | Command                         | Purpose                                                                                 |
| --------------- | ------------------------------- | --------------------------------------------------------------------------------------- |
| `desktop:build` | `bun scripts/build-desktop.mjs` | Detects the host OS and starts the production Tauri build with matching bundle targets. |
| `desktop:dev`   | `tauri dev`                     | Starts the Tauri application in development mode using the Vite development server.     |

The existing `build` script remains the frontend production build:

```bash
tsc -b && vite build
```

## Operating-system detection and bundles

`scripts/build-desktop.mjs` uses `process.platform` and invokes the local
Tauri CLI with these explicit bundle targets:

| Detected platform  | Tauri bundle arguments | Build result                                             |
| ------------------ | ---------------------- | -------------------------------------------------------- |
| `linux`            | `--bundles deb,rpm`    | Raw executable, Debian package, and RPM package          |
| `darwin`           | `--bundles dmg`        | Raw application build and DMG installer                  |
| `win32`            | `--bundles msi,nsis`   | Raw application build, MSI installer, and NSIS installer |
| Any other platform | `--no-bundle`          | Raw host executable only                                 |

The script preserves Tauri's exit status, prints a useful error if the Tauri
CLI cannot start, and uses the Windows shell when required.

AppImage is intentionally not requested by the automated Linux command. The
raw executable is always generated, while `.deb` and `.rpm` are the selected
native Linux installer formats.

## Tauri configuration changes

`src-tauri/tauri.conf.json` was corrected so that Tauri uses the actual Vite
commands and output directory:

| Setting                    | Configured value                        | Reason                                                                                        |
| -------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------- |
| `build.frontendDist`       | `../dist`                               | Vite writes the production frontend to `dist`, not `build`.                                   |
| `build.beforeDevCommand`   | `bun run dev`                           | Runs the Vite development server before Tauri development mode.                               |
| `build.beforeBuildCommand` | `bun run build`                         | Runs the project's TypeScript and Vite production build before Rust packaging.                |
| `identifier`               | `io.github.amogh007rin.modern-database` | Replaces Tauri's forbidden default `com.tauri.dev` identifier with a valid unique identifier. |

The Tauri bundle configuration remains active. The explicit `--bundles`
arguments supplied by `desktop:build` determine the platform-specific package
formats listed above.

## Linux output and use

The Linux build was run successfully with:

```bash
bun run desktop:build
```

It produced these files:

| Artifact         | Location                                                        |
| ---------------- | --------------------------------------------------------------- |
| Executable       | `src-tauri/target/release/app`                                  |
| Debian installer | `src-tauri/target/release/bundle/deb/client_0.1.0_amd64.deb`    |
| RPM installer    | `src-tauri/target/release/bundle/rpm/client-0.1.0-1.x86_64.rpm` |

To run the raw Linux executable directly:

```bash
./src-tauri/target/release/app
```

Build artifacts are kept out of version control by the existing
`src-tauri/.gitignore` rule for `/target/`.

## Lint configuration

`eslint.config.js` now globally ignores `src-tauri/target` in addition to
`dist`. Rust/Tauri build output can contain generated JavaScript assets that
are not application source files and must not be passed to ESLint.

## Verification completed

The configuration was verified by running:

```bash
bun run desktop:build
bun run lint
```

Both commands completed successfully. The build generated the Linux
executable, `.deb`, and `.rpm` artifacts listed above.
