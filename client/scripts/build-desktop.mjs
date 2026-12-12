import { spawnSync } from "node:child_process";

const bundleTargets = {
    // AppImage is intentionally excluded: the raw executable is always produced,
    // while deb/rpm packages use the host's native package managers.
    linux: "deb,rpm",
    darwin: "dmg",
    win32: "msi,nsis",
};

const targets = bundleTargets[process.platform];
const args = ["build"];

if (targets) {
    args.push("--bundles", targets);
} else {
    // Still produce a host executable on an unsupported desktop platform.
    args.push("--no-bundle");
}

console.log(
    `Building for ${process.platform}${targets ? ` (${targets})` : " (executable only)"}...`,
);

const result = spawnSync("tauri", args, {
    stdio: "inherit",
    shell: process.platform === "win32",
});

if (result.error) {
    console.error(`Could not start the Tauri CLI: ${result.error.message}`);
    process.exit(1);
}

process.exit(result.status ?? 1);
