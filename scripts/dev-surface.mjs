#!/usr/bin/env node
/**
 * Starts `next dev` for one or more surfaces, each with its own
 * APP_MODE, port and NEXT_DIST_DIR so the firm app and the portal can run side by side.
 *
 *   node scripts/dev-surface.mjs app            -> firm app on 3001, .next-app
 *   node scripts/dev-surface.mjs portal         -> portal on 3002, .next-portal
 *   node scripts/dev-surface.mjs app portal     -> both, output prefixed per surface
 *
 * Without a separate dist dir a second `next dev` refuses to start (the lock in .next),
 * and without APP_MODE=portal the portal inherits APP_MODE=firm from .env.local and
 * redirects every portal route to itself.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const SURFACES = {
  landing: { mode: "landing", port: "3000", distDir: ".next" },
  app: { mode: "firm", port: "3001", distDir: ".next-app" },
  portal: { mode: "portal", port: "3002", distDir: ".next-portal" },
};

const names = process.argv.slice(2);

if (names.length === 0 || names.some((n) => !(n in SURFACES))) {
  console.error(`usage: dev-surface.mjs <${Object.keys(SURFACES).join("|")}>...`);
  process.exit(2);
}

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const children = [];

function prefixLines(name, stream, out) {
  let buffered = "";
  stream.on("data", (chunk) => {
    buffered += chunk.toString();
    const lines = buffered.split(/\r?\n/);
    buffered = lines.pop() ?? "";
    for (const line of lines) out.write(names.length > 1 ? `[${name}] ${line}\n` : `${line}\n`);
  });
  stream.on("end", () => {
    if (buffered) out.write(names.length > 1 ? `[${name}] ${buffered}\n` : `${buffered}\n`);
  });
}

function stopAll(code) {
  for (const child of children) {
    if (child.exitCode === null) child.kill();
  }
  process.exitCode = code;
}

for (const name of names) {
  const surface = SURFACES[name];
  const child = spawn(process.execPath, [nextBin, "dev", "-p", surface.port], {
    env: { ...process.env, APP_MODE: surface.mode, NEXT_DIST_DIR: surface.distDir },
    stdio: ["inherit", "pipe", "pipe"],
  });
  prefixLines(name, child.stdout, process.stdout);
  prefixLines(name, child.stderr, process.stderr);
  child.on("exit", (code) => {
    // One surface dying takes the others down, so a half-running pair never looks healthy.
    stopAll(code ?? 1);
  });
  children.push(child);
}

process.on("SIGINT", () => stopAll(130));
process.on("SIGTERM", () => stopAll(143));
