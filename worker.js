/**
 * Standalone Cloudflare Worker for greenscreen.soupup.ai
 * Serves Streamable HTTP MCP (POST /mcp), REST Search (/api/search),
 * Health (/api/health), R2 Range-streamed MP4/JPG CDN (/gs/*), and Web UI.
 */

import {
  PROTOCOL_VERSION,
  SERVER_INFO,
  TOOLS,
  buildCatalog,
  executeTool,
  handleJsonRpc,
} from "./src/engine.js";

let memCatalog = null;
let memTs = 0;
const CATALOG_TTL_MS = 60_000;

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
    ...extra,
  };
}

async function getCatalog(env, origin) {
  const now = Date.now();
  if (memCatalog && now - memTs < CATALOG_TTL_MS) return memCatalog;

  let raw = [];
  if (env.GS_BUCKET) {
    try {
      const obj = await env.GS_BUCKET.get("manifest.json");
      if (obj) raw = await obj.json();
    } catch {}
  }
  if (!raw.length && env.ASSETS) {
    try {
      const resp = await env.ASSETS.fetch(new Request(`${origin}/greenscreen-manifest.json`));
      if (resp.ok) raw = await resp.json();
    } catch {}
  }

  memCatalog = buildCatalog(raw, origin);
  memTs = now;
  return memCatalog;
}

async function serveR2Object(request, env, key) {
  if (!env.GS_BUCKET) return new Response("R2 bucket not bound", { status: 503 });

  const rangeHeader = request.headers.get("Range");
  let obj;
  let status = 200;
  let contentRange = null;

  if (rangeHeader) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (m) {
      const head = await env.GS_BUCKET.head(key);
      if (!head) return new Response("Not found", { status: 404 });
      const size = head.size;
      const start = m[1] === "" ? Math.max(0, size - Number(m[2])) : Number(m[1]);
      const end = m[2] === "" ? size - 1 : Math.min(size - 1, Number(m[2]));
      if (start > end || start >= size) {
        return new Response("Range Not Satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${size}` },
        });
      }
      obj = await env.GS_BUCKET.get(key, { range: { offset: start, length: end - start + 1 } });
      status = 206;
      contentRange = `bytes ${start}-${end}/${size}`;
    }
  }

  if (!obj) {
    obj = await env.GS_BUCKET.get(key);
  }
  if (!obj) return new Response("Not found", { status: 404 });

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("Access-Control-Allow-Origin", "*");
  if (contentRange) headers.set("Content-Range", contentRange);

  const url = new URL(request.url);
  if (url.searchParams.get("dl") === "1") {
    const filename = key.split("/").pop() || "greenscreen.mp4";
    headers.set("Content-Disposition", `attachment; filename="${filename.replace(/["\\\r\n]/g, "_")}"`);
  }

  return new Response(request.method === "HEAD" ? null : obj.body, { status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = `${url.protocol}//${url.host}`;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (url.pathname.startsWith("/gs/")) {
      const key = decodeURIComponent(url.pathname.slice(4));
      return serveR2Object(request, env, key);
    }

    if (url.pathname === "/greenscreen-manifest.json") {
      const catalog = await getCatalog(env, origin);
      return new Response(JSON.stringify(catalog.raw), {
        status: 200,
        headers: corsHeaders({
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=60, s-maxage=120",
        }),
      });
    }

    if (url.pathname === "/api/health") {
      const catalog = await getCatalog(env, origin);
      return new Response(
        JSON.stringify({
          ok: true,
          service: SERVER_INFO.name,
          protocol: PROTOCOL_VERSION,
          mcp: `${origin}/mcp`,
          total_greenscreens: catalog.raw.length,
          categories: catalog.categoriesResult.categories,
        }),
        { status: 200, headers: corsHeaders({ "Content-Type": "application/json" }) }
      );
    }

    if (url.pathname === "/api/search") {
      const catalog = await getCatalog(env, origin);
      const data = executeTool(catalog, "search_greenscreen", {
        query: url.searchParams.get("q") || "",
        category: url.searchParams.get("category") || undefined,
        max_duration_sec: url.searchParams.get("max_duration")
          ? Number(url.searchParams.get("max_duration"))
          : undefined,
        limit: Number(url.searchParams.get("limit") || 20),
      });
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: corsHeaders({ "Content-Type": "application/json" }),
      });
    }

    if (url.pathname === "/.well-known/mcp.json") {
      return new Response(
        JSON.stringify({ mcpServers: { "soupup-greenscreen": { url: `${origin}/mcp` } } }),
        { status: 200, headers: corsHeaders({ "Content-Type": "application/json" }) }
      );
    }

    if (url.pathname === "/mcp" || url.pathname === "/mcp/") {
      if (request.method === "POST") {
        let body;
        try {
          body = await request.json();
        } catch {
          return new Response(
            JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }),
            { status: 400, headers: corsHeaders({ "Content-Type": "application/json" }) }
          );
        }
        const catalog = await getCatalog(env, origin);
        if (Array.isArray(body)) {
          const replies = body.map((m) => handleJsonRpc(catalog, m)).filter((r) => r !== null);
          return new Response(JSON.stringify(replies), {
            status: 200,
            headers: corsHeaders({ "Content-Type": "application/json" }),
          });
        }
        const reply = handleJsonRpc(catalog, body);
        if (reply === null) return new Response(null, { status: 202, headers: corsHeaders() });
        return new Response(JSON.stringify(reply), {
          status: 200,
          headers: corsHeaders({ "Content-Type": "application/json" }),
        });
      }

      return new Response(
        JSON.stringify(
          {
            ...SERVER_INFO,
            protocol: "MCP Streamable HTTP (JSON-RPC 2.0)",
            protocolVersion: PROTOCOL_VERSION,
            endpoint: `${origin}/mcp`,
            auth: "none (100% public freeware)",
            tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
          },
          null,
          2
        ),
        { status: 200, headers: corsHeaders({ "Content-Type": "application/json" }) }
      );
    }

    if (url.pathname === "/" && env.ASSETS) {
      return env.ASSETS.fetch(new Request(`${origin}/greenscreen`, request));
    }

    return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
  },
};
