/**
 * soupup.ai Green Screen MCP — Core Catalog, Search & JSON-RPC 2.0 Engine
 * Shared by both the Cloudflare Worker (Streamable HTTP) and local Node.js stdio server.
 */

export const PROTOCOL_VERSION = "2025-03-26";

export const SERVER_INFO = {
  name: "soupup-greenscreen-mcp",
  version: "1.0.0",
  title: "soupup.ai Green Screen Memes, Overlays & VFX MCP",
  description:
    "Free, zero-auth, pixel-verified chroma-key green screen MP4 library (viral global memes, Indian meme green screens, subscribe/social CTAs, VFX overlays, gaming & anime) with auto-detected chroma hex and ready-to-run FFmpeg chromakey commands.",
};

export const SCENE_KEYWORDS = {
  reaction: ["travolta", "eye roll", "crying", "shocked", "mr bean", "kermit", "the rock", "khaby", "rajpal", "baburao"],
  dance: ["vibing", "dancing", "pedro", "toothless", "snoop", "shrek", "skeleton", "frog", "fortnite", "uncle"],
  subscribe_cta: ["subscribe", "bell", "follow", "like", "share", "comment", "thumbs up", "notification"],
  explosion_vfx: ["explosion", "nuke", "fire", "lightning", "smoke", "cracked", "glitch", "tnt", "fireball"],
  money: ["money", "cash", "paisa", "7 crore", "coin", "mrbeast", "dollar", "rupee", "bitcoin"],
  indian_comedy: ["hera pheri", "baburao", "akshay", "rajpal", "puneet", "hindustani", "jethalal", "cid", "panchayat", "welcome", "mirzapur", "kbc"],
  fail: ["wasted", "moye", "crying", "coffin", "falling", "wrong", "cross", "ejected", "bonk", "game over"],
  celebration: ["confetti", "cheers", "siuuu", "mission passed", "checkmark", "sparkles", "hearts", "balloon"],
  anime_gaming: ["goku", "naruto", "gojo", "jojo", "minecraft", "among us", "mario", "sonic", "roblox", "hitmarker", "crosshair"],
};

export const TOOLS = [
  {
    name: "list_greenscreen_categories",
    description:
      "List all green screen categories (Global Memes, Indian Memes, VFX & Overlays, Subscribe & Social, Gaming & Anime) with exact counts and scene moments.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "search_greenscreen",
    description:
      "Search pixel-verified chroma-key green screen MP4 clips. Returns direct MP4 URLs, thumbnails, auto-detected exact chroma hex color, and ready-to-run FFmpeg chromakey commands.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Keywords to match (e.g. 'cat vibing', 'subscribe', 'explosion', 'money', 'baburao', 'confused travolta', 'confetti', 'fire').",
        },
        category: {
          type: "string",
          enum: ["gs-global-memes", "gs-indian-memes", "gs-overlays-vfx", "gs-subscribe-social", "gs-gaming-anime"],
        },
        max_duration_sec: { type: "number" },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "recommend_greenscreen_for_scene",
    description:
      "Get curated green screen overlays for a specific editing beat (reaction, dance, subscribe_cta, explosion_vfx, money, indian_comedy, fail, celebration, anime_gaming).",
    inputSchema: {
      type: "object",
      required: ["moment"],
      properties: {
        moment: { type: "string", enum: Object.keys(SCENE_KEYWORDS) },
        limit: { type: "integer", minimum: 1, maximum: 25 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_greenscreen_details",
    description:
      "Get direct MP4 URL, thumbnail, auto-detected chroma key hex, ready-to-run FFmpeg chromakey composite command, and Remotion snippet for a specific green screen clip.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: {
          type: "string",
          description: "Green screen ID from search_greenscreen (e.g. 'greenscreen/cat-vibing.mp4').",
        },
      },
      additionalProperties: false,
    },
  },
];

const STOPWORDS = new Set([
  "green", "screen", "greenscreen", "chroma", "key", "video", "clip", "clips",
  "mp4", "overlay", "template", "free", "download", "the", "a", "an", "for", "of", "in", "with",
]);

export function normalizeSearchText(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[-_./\\]+/g, " ")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildChromaCommand(file, chromaHex = "0x00ff00") {
  return `ffmpeg -i bg.mp4 -i "${file}" -filter_complex "[1:v]chromakey=${chromaHex}:0.22:0.08[ck];[0:v][ck]overlay=(W-w)/2:(H-h)/2:shortest=1" -c:a copy output.mp4`;
}

export function enrichClip(item, origin = "https://greenscreen.soupup.ai") {
  const base = origin.replace(/\/+$/, "");
  const streamUrl = `${base}${encodeURI(item.url)}`;
  const downloadUrl = `${streamUrl}?dl=1`;
  const thumbUrl = item.thumb ? `${base}${encodeURI(item.thumb)}` : null;
  const chroma = item.chroma || "0x00ff00";
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    file: item.file,
    duration_sec: item.dur ?? null,
    size_kb: item.kb ?? null,
    resolution: item.res || "720p",
    has_audio: Boolean(item.hasAudio),
    chroma_hex: chroma,
    green_ratio: item.greenRatio ?? null,
    license: item.license || "Green Screen Template",
    commercial_safe: Boolean(item.cc0),
    tags: item.tags || [],
    stream_url: streamUrl,
    download_url: downloadUrl,
    thumbnail_url: thumbUrl,
    ffmpeg_chromakey: buildChromaCommand(item.file, chroma),
  };
}

export function buildCatalog(rawList, origin = "https://greenscreen.soupup.ai") {
  const raw = Array.isArray(rawList) ? rawList : [];
  const indexed = [];
  const byId = new Map();
  const bySlug = new Map();
  const catCounts = new Map();

  for (const item of raw) {
    const enriched = enrichClip(item, origin);
    const nameLower = normalizeSearchText(item.name);
    const tagsNorm = normalizeSearchText((item.tags || []).join(" "));
    const catLower = String(item.category || "").toLowerCase();
    const catNorm = normalizeSearchText(item.category);
    const fileNorm = normalizeSearchText(item.file);
    const hay = `${nameLower} ${tagsNorm} ${catNorm} ${fileNorm}`.trim();
    const entry = { raw: item, enriched, nameLower, tagsNorm, catLower, catNorm, hay };

    indexed.push(entry);
    byId.set(item.id, entry);
    const slug = String(item.file || "").replace(/\.[^.]+$/, "");
    if (slug) {
      bySlug.set(slug, entry);
      bySlug.set(`greenscreen/${slug}`, entry);
    }
    catCounts.set(item.category, (catCounts.get(item.category) || 0) + 1);
  }

  const categories = [...catCounts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  return {
    raw,
    indexed,
    byId,
    bySlug,
    categoriesResult: {
      total_greenscreens: raw.length,
      categories,
      supported_scene_moments: Object.keys(SCENE_KEYWORDS),
      cdn_origin: origin,
    },
  };
}

export function executeTool(catalog, name, args = {}) {
  if (name === "list_greenscreen_categories") {
    return catalog.categoriesResult;
  }

  if (name === "search_greenscreen") {
    const rawQ = String(args?.query || "").trim();
    const q = normalizeSearchText(rawQ);
    const tokens = q ? q.split(" ").filter(Boolean) : [];
    const specificTokens = tokens.filter((t) => t.length >= 2 && !STOPWORDS.has(t));
    const category = args?.category ? String(args.category).toLowerCase() : null;
    const maxDur = typeof args?.max_duration_sec === "number" ? args.max_duration_sec : null;
    const limit = Math.min(50, Math.max(1, Number(args?.limit || 15)));

    const activeTokens = specificTokens.length ? specificTokens : tokens;
    const scoreEntry = (entry, tokList) => {
      let score = 0;
      if (q && entry.nameLower === q) score += 150;
      else if (q && entry.nameLower.includes(q)) score += 100;
      else if (q && entry.tagsNorm.includes(q)) score += 80;
      for (const tok of tokList) {
        if (entry.nameLower.includes(tok)) score += 25;
        else if (entry.tagsNorm.includes(tok)) score += 18;
        else if (entry.hay.includes(tok)) score += 10;
      }
      return score;
    };

    const filtered = catalog.indexed.filter((entry) => {
      if (category && entry.catLower !== category) return false;
      if (maxDur !== null && entry.raw.dur != null && entry.raw.dur > maxDur) return false;
      return true;
    });

    if (!activeTokens.length) {
      return {
        query: rawQ,
        total_matches: filtered.length,
        items: filtered.slice(0, limit).map((e) => e.enriched),
      };
    }

    // Primary AND match
    let scored = [];
    for (const entry of filtered) {
      if (activeTokens.every((t) => entry.hay.includes(t))) {
        scored.push({ entry, score: scoreEntry(entry, activeTokens) });
      }
    }

    // Ranked OR fallback when multi-word query is overly narrow
    if (scored.length === 0 && activeTokens.length > 1) {
      for (const entry of filtered) {
        let matched = 0;
        for (const t of activeTokens) if (entry.hay.includes(t)) matched++;
        if (matched > 0) {
          scored.push({ entry, score: matched * 30 + scoreEntry(entry, activeTokens) });
        }
      }
    }

    scored.sort((a, b) => b.score - a.score || (a.entry.raw.dur ?? 99) - (b.entry.raw.dur ?? 99));
    return {
      query: rawQ,
      total_matches: scored.length,
      items: scored.slice(0, limit).map((s) => s.entry.enriched),
    };
  }

  if (name === "recommend_greenscreen_for_scene") {
    const moment = args?.moment;
    const kws = SCENE_KEYWORDS[moment];
    if (!kws) {
      throw new Error(`Unknown moment '${moment}'. Valid: ${Object.keys(SCENE_KEYWORDS).join(", ")}`);
    }
    const limit = Math.min(25, Math.max(1, Number(args?.limit || 10)));
    const scored = [];
    for (const entry of catalog.indexed) {
      let score = 0;
      for (const rawKw of kws) {
        const kw = normalizeSearchText(rawKw);
        if (kw && entry.hay.includes(kw)) score += entry.catNorm.includes(kw) ? 3 : 2;
      }
      if (score > 0) scored.push({ entry, score });
    }
    scored.sort((a, b) => b.score - a.score || (a.entry.raw.dur ?? 99) - (b.entry.raw.dur ?? 99));
    return {
      moment,
      total_matches: scored.length,
      items: scored.slice(0, limit).map((s) => s.entry.enriched),
    };
  }

  if (name === "get_greenscreen_details") {
    const id = String(args?.id || "");
    const clean = id.replace(/\.[^.]+$/, "");
    const entry = catalog.byId.get(id) || catalog.bySlug.get(id) || catalog.bySlug.get(clean);
    if (!entry) throw new Error(`Green screen not found: '${id}'`);
    const item = entry.enriched;
    return {
      ...item,
      snippets: {
        curl: `curl -L "${item.download_url}" -o "${item.file}"`,
        ffmpeg_chromakey_overlay: item.ffmpeg_chromakey,
        remotion: `<OffthreadVideo src="${item.stream_url}" />`,
      },
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

export function handleJsonRpc(catalog, msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return {
      jsonrpc: "2.0",
      id: msg?.id ?? null,
      error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" },
    };
  }

  const { id, method, params } = msg;

  // Notifications have no id and expect no response body
  if (method && method.startsWith("notifications/")) {
    return null;
  }

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
        },
        serverInfo: SERVER_INFO,
        instructions:
          "Use list_greenscreen_categories, search_greenscreen, recommend_greenscreen_for_scene, and get_greenscreen_details to discover pixel-verified chroma-key green screen MP4s. Every result includes direct MP4 URLs, auto-detected chroma_hex, and ready-to-run FFmpeg chromakey overlay commands.",
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const toolArgs = params?.arguments || {};
    try {
      const data = executeTool(catalog, toolName, toolArgs);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: `Error: ${err.message}` }],
          isError: true,
        },
      };
    }
  }

  if (method === "resources/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        resources: [
          {
            uri: "soupup-greenscreen://manifest",
            name: "Green Screen Catalog Manifest",
            description: `Complete JSON catalog of all ${catalog.raw.length} pixel-verified green screen MP4 templates.`,
            mimeType: "application/json",
          },
        ],
      },
    };
  }

  if (method === "resources/read") {
    if (params?.uri === "soupup-greenscreen://manifest") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          contents: [
            {
              uri: "soupup-greenscreen://manifest",
              mimeType: "application/json",
              text: JSON.stringify(catalog.raw),
            },
          ],
        },
      };
    }
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32002, message: `Resource not found: ${params?.uri}` },
    };
  }

  return {
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}
