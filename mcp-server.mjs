#!/usr/bin/env node
/**
 * Standalone Node.js MCP Stdio Server for soupup-greenscreen-mcp.
 * Runs all 4 Green Screen MCP tools locally against the verified catalog manifest
 * (bundled in ./public/greenscreen-manifest.json with optional live refresh).
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { buildCatalog, handleJsonRpc } from "./src/engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CDN_ORIGIN = process.env.SOUPUP_GREENSCREEN_ORIGIN || "https://greenscreen.soupup.ai";
const MANIFEST_PATH =
  process.env.SOUPUP_GREENSCREEN_MANIFEST ||
  path.join(__dirname, "public", "greenscreen-manifest.json");

function loadLocalManifest() {
  try {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  } catch {
    return [];
  }
}

let catalog = buildCatalog(loadLocalManifest(), CDN_ORIGIN);

// Optional background refresh from live manifest when online (non-blocking)
if (process.env.SOUPUP_OFFLINE !== "1") {
  fetch(`${CDN_ORIGIN}/greenscreen-manifest.json`, {
    headers: { "User-Agent": "soupup-greenscreen-mcp/1.0" },
    signal: AbortSignal.timeout(4000),
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (Array.isArray(data) && data.length >= catalog.raw.length) {
        catalog = buildCatalog(data, CDN_ORIGIN);
      }
    })
    .catch(() => {});
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"
    );
    return;
  }

  const reply = handleJsonRpc(catalog, msg);
  if (reply !== null) {
    process.stdout.write(JSON.stringify(reply) + "\n");
  }
});
