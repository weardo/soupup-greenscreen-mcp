# soupup.ai Green Screen — Free Chroma-Verified Green Screen Memes, VFX Overlays & MCP Server

[![Live Site](https://img.shields.io/badge/Live-greenscreen.soupup.ai-22C55E?style=flat-square)](https://greenscreen.soupup.ai)
[![MCP Endpoint](https://img.shields.io/badge/MCP-greenscreen.soupup.ai%2Fmcp-00F0FF?style=flat-square)](https://greenscreen.soupup.ai/mcp)
[![Clips](https://img.shields.io/badge/Clips-1%2C177%2B%20Verified%20MP4s-white?style=flat-square)](https://greenscreen.soupup.ai/api/health)
[![License: MIT](https://img.shields.io/badge/Code%20License-MIT-blue?style=flat-square)](LICENSE)

**Free, zero-ads, zero-auth** library of **1,177+ pixel-verified green screen MP4 templates** (VFX overlays, fire/explosions/smoke, subscribe & social CTAs, global viral memes, Indian meme green screens, gaming & anime) built for video editors, Instagram Reels, YouTube Shorts, and **AI video-making agents** (FFmpeg, Remotion, Claude, Cursor, Antigravity, Windsurf, OpenCode).

Every clip is verified via RGB24 chroma-key pixel analysis (`green_ratio >= 16%`), normalized to compact 720p H.264 MP4 (`+faststart`, HTTP 206 Range streaming on Cloudflare R2), and tagged with its **exact median green screen hex color** (e.g. `0x00ff18`) plus a ready-to-run **FFmpeg `chromakey` overlay command**.

- **Web Studio (Instant Preview + Optional Live Key Removal + 1-Click FFmpeg & MP4 Download):** https://greenscreen.soupup.ai
- **Remote MCP Server (Streamable HTTP / JSON-RPC 2.0, Zero Auth):** `https://greenscreen.soupup.ai/mcp`
- **REST Search Fallback:** `https://greenscreen.soupup.ai/api/search?q=explosion&limit=10`
- **LLM Docs:** https://greenscreen.soupup.ai/llms.txt · https://greenscreen.soupup.ai/llms-full.txt
- **Companion SFX & Indian Meme Audio MCP:** https://sfx.soupup.ai ([`weardo/soupup-sfx-mcp`](https://github.com/weardo/soupup-sfx-mcp))

---

## Connect via MCP (Zero Auth)

Add this to your MCP client config (**Antigravity, Claude Desktop/Code, Cursor, Windsurf, OpenCode, Cline**):

```json
{
  "mcpServers": {
    "soupup-greenscreen": {
      "url": "https://greenscreen.soupup.ai/mcp"
    }
  }
}
```

### MCP Tools

| Tool | Description |
| :--- | :--- |
| `list_greenscreen_categories` | List all 5 green screen categories (`gs-overlays-vfx`, `gs-global-memes`, `gs-subscribe-social`, `gs-gaming-anime`, `gs-indian-memes`) with exact clip counts. |
| `search_greenscreen` | Search 1,177+ pixel-verified green screen MP4s by `query`, `category`, `max_duration_sec`, `has_audio`, and `limit`. Returns direct MP4 URLs, thumbnail URLs, resolution, detected `chroma` hex, and FFmpeg `chromakey` command. |
| `recommend_greenscreen_for_scene` | Scene-aware green screen recommendations for editing beats (`reaction`, `subscribe_cta`, `explosion_vfx`, `indian_meme`, `celebration`, `gaming_anime`, `transition`, `money_hype`). |
| `get_greenscreen_details` | Get full metadata, direct CDN `stream_url` / `download_url`, detected chroma hex, plus ready-to-run `curl`, **FFmpeg `chromakey`**, and **Remotion** snippets. |

---

## Quick Test (`curl`)

```bash
curl -s https://greenscreen.soupup.ai/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_greenscreen","arguments":{"query":"explosion","limit":5}}}'
```

---

## Categories (1,177+ Pixel-Verified Clips)

- **VFX & Editing Overlays (`gs-overlays-vfx`) — 764+ MP4s** (fire, explosions, smoke, confetti, cash rain, hearts, arrows, timers, transitions, phone/laptop mockups)
- **Global Meme Green Screens (`gs-global-memes`) — 258+ MP4s** (Confused Travolta, Cat Vibing, OIIA Cat, Pedro Raccoon, Snoop Dogg, Rickroll, GTA Wasted, cartoons, reactions)
- **Subscribe & Social CTAs (`gs-subscribe-social`) — 84+ MP4s** (YouTube subscribe & bell animations, Instagram follow/like heart bursts, notification popups)
- **Gaming & Anime (`gs-gaming-anime`) — 53+ MP4s** (crosshairs, game over, Minecraft, Among Us, Goku/Naruto/Gojo VFX, sports & retro gaming)
- **Indian Meme Green Screens (`gs-indian-memes`) — 18+ MP4s** (Hera Pheri, Baburao, Akshay Kumar, Rajpal Yadav, Jethalal, CID, Panchayat, Ashneer Grover)

---

## Source Code & Architecture

Powered by Cloudflare Workers + Cloudflare R2 (`soupup-greenscreen`, zero egress, HTTP 206 Range streaming). Full Worker & ingestion pipeline lives in [`weardo/soupup-sfx-mcp`](https://github.com/weardo/soupup-sfx-mcp).
