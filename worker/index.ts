/**
 * Cloudflare Worker entry point for the Builderco test deployment.
 *
 * Routing order:
 *   1. /api/*            -> the same Express app that runs on Vercel
 *                           (server/index.ts), bridged through Cloudflare's
 *                           node:http integration.
 *   2. existing files    -> served from the Workers Static Assets binding
 *                           (dist/spa: JS, CSS, icons, manifest, sw.js, ...).
 *   3. navigation routes -> index.html (client-side React Router).
 *   4. anything else     -> real 404, so a missing JS/CSS file never returns
 *                           HTML that would leave the page blank.
 */
import http from "node:http";
import { httpServerHandler } from "cloudflare:node";
import { createServer } from "../server/index";

interface Env {
  ASSETS: {
    fetch(input: Request | string, init?: RequestInit): Promise<Response>;
  };
}

const app = createServer();
const nodeServer = http.createServer(app);
nodeServer.listen(3000);

const apiHandler = httpServerHandler({ port: 3000 });

const ASSET_DESTS = new Set([
  "script",
  "style",
  "image",
  "font",
  "worker",
  "sharedworker",
  "manifest",
]);

const looksLikeAssetRequest = (request: Request, url: URL): boolean => {
  const dest = (request.headers.get("Sec-Fetch-Dest") || "").toLowerCase();
  if (ASSET_DESTS.has(dest)) return true;
  const lastSegment = url.pathname.split("/").pop() || "";
  return lastSegment.includes(".");
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return apiHandler.fetch(request);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    }

    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) {
      return assetResponse;
    }

    if (!looksLikeAssetRequest(request, url)) {
      const indexUrl = new URL("/index.html", url);
      return env.ASSETS.fetch(
        new Request(indexUrl.toString(), {
          method: request.method,
          headers: request.headers,
        }),
      );
    }

    return new Response("Not Found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
};
