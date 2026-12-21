# soupup-greenscreen-mcp — Chroma-Verified Green Screen Memes, VFX Overlays & MCP Server

[![Live Studio](https://img.shields.io/badge/Live-greenscreen.soupup.ai-22C55E?style=flat-square)](https://greenscreen.soupup.ai)
[![MCP Endpoint](https://img.shields.io/badge/MCP-greenscreen.soupup.ai%2Fmcp-00F0FF?style=flat-square)](https://greenscreen.soupup.ai/mcp)
[![Clips](https://img.shields.io/badge/Clips-1%2C177%2B%20Verified%20MP4s-white?style=flat-square)](https://greenscreen.soupup.ai/api/health)
[![License: MIT](https://img.shields.io/badge/Code%20License-MIT-blue?style=flat-square)](LICENSE)

**Self-contained, zero-dependency MCP server** (both **local Node.js stdio** and **Cloudflare Workers Streamable HTTP**) + Web Studio + RGB24 chroma-key ingestion pipeline for **1,177+ pixel-verified green screen MP4 templates** (VFX overlays, fire/explosions/smoke, subscribe & social CTAs, viral memes, gaming & anime).

Every clip in the catalog is verified via RGB24 chroma-key pixel analysis (`green_ratio >= 16%`), normalized to compact 720p H.264 MP4 (`+faststart`, HTTP 206 Range streaming), and tagged with its **exact median green screen hex color** (e.g. `0x00ff18`) plus a ready-to-run **FFmpeg `chromakey` overlay command**.

- **Hosted Web Studio:** https://greenscreen.soupup.ai
- **Hosted Remote MCP (Streamable HTTP, Zero Auth):** `https://greenscreen.soupup.ai/mcp`
- **REST Search Fallback:** `https://greenscreen.soupup.ai/api/search?q=explosion&limit=10`

---

## Repository Architecture

This repository contains the complete standalone server, frontend, catalog manifest, and ingestion pipeline:

- [`src/engine.js`](src/engine.js) — Core MCP server implementation: catalog indexing, ranked multi-token search with OR-fallback, scene-moment recommendations, FFmpeg/Remotion snippet generation, and JSON-RPC 2.0 router (`initialize`, `ping`, `tools/list`, `tools/call`, `resources/list`, `resources/read`).
- [`mcp-server.mjs`](mcp-server.mjs) — Standalone local Node.js MCP stdio server that runs `src/engine.js` directly against the bundled [`public/greenscreen-manifest.json`](public/greenscreen-manifest.json) (works offline and inside Docker; optionally refreshes metadata in the background when online).
- [`worker.js`](worker.js) & [`wrangler.jsonc`](wrangler.jsonc) — Standalone Cloudflare Worker serving Streamable HTTP `POST /mcp`, `/api/search`, `/api/health`, `/.well-known/mcp.json`, HTTP 206 Range-streamed Cloudflare R2 media (`/gs/*`), and the web UI.
- [`public/greenscreen.html`](public/greenscreen.html) — Infinite-scroll Green Screen Studio frontend with optional live Canvas chroma-key preview and 1-click FFmpeg command copy.
- [`scripts/ingest-greenscreen.py`](scripts/ingest-greenscreen.py) & [`scripts/ingest-greenscreen-stock.py`](scripts/ingest-greenscreen-stock.py) — RGB24 pixel chroma-key verifier, median green hex detector, H.264 normalizer, thumbnail generator, and Cloudflare R2 uploader.
- [`Dockerfile`](Dockerfile) — Minimal `node:20-alpine` image running the standalone stdio server (`node /app/mcp-server.mjs`).

---

## Usage

### Option 1: Connect to the Hosted Zero-Auth Remote MCP

Add this to **Claude Desktop/Code, Cursor, Antigravity, Windsurf, OpenCode, or Cline**:

```json
{
  "mcpServers": {
    "soupup-greenscreen": {
      "url": "https://greenscreen.soupup.ai/mcp"
    }
  }
}
```

### Option 2: Run Locally via Node.js (Stdio) or Docker

```bash
# Node.js >= 20 (zero npm dependencies required)
node mcp-server.mjs

# Or via Docker
docker build -t soupup-greenscreen-mcp .
docker run -i --rm soupup-greenscreen-mcp
```

MCP client stdio config:

```json
{
  "mcpServers": {
    "soupup-greenscreen": {
      "command": "node",
      "args": ["/path/to/soupup-greenscreen-mcp/mcp-server.mjs"]
    }
  }
}
```

### Option 3: Self-Host on Cloudflare Workers + R2

```bash
wrangler r2 bucket create soupup-greenscreen
wrangler deploy
```

---

## MCP Tools & Resources

| Tool | Description |
| :--- | :--- |
| `list_greenscreen_categories` | List all 5 green screen categories (`gs-overlays-vfx`, `gs-global-memes`, `gs-subscribe-social`, `gs-gaming-anime`, `gs-indian-memes`) with exact counts and supported scene moments. |
| `search_greenscreen` | Search 1,177+ pixel-verified green screen MP4s by `query`, `category`, `max_duration_sec`, and `limit`. Returns direct MP4 URLs, thumbnail URLs, resolution, detected `chroma_hex`, and FFmpeg `chromakey` command. |
| `recommend_greenscreen_for_scene` | Scene-aware green screen recommendations for editing beats (`reaction`, `dance`, `subscribe_cta`, `explosion_vfx`, `money`, `indian_comedy`, `fail`, `celebration`, `anime_gaming`). |
| `get_greenscreen_details` | Get full metadata, direct CDN `stream_url` / `download_url`, detected chroma hex, plus ready-to-run `curl`, **FFmpeg `chromakey`**, and **Remotion** snippets. |

**Resource:** `soupup-greenscreen://manifest` — Complete JSON catalog of all verified green screen templates.

---

## Quick Test (`curl` & stdio)

```bash
# Test Remote HTTP MCP
curl -s https://greenscreen.soupup.ai/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_greenscreen","arguments":{"query":"explosion","limit":5}}}'

# Test Local Stdio Server (completely offline)
SOUPUP_OFFLINE=1 node mcp-server.mjs <<'EOF'
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_greenscreen","arguments":{"query":"explosion","limit":2}}}
EOF
```

---

## License

Code in this repository is licensed under **MIT** ([`LICENSE`](LICENSE)). Hosted green screen media assets include per-clip license metadata (`Pixabay Free License`, `Pexels Free License`, `Mixkit Free License`, or `Green Screen Template`).
