// Minimal ambient declaration for Cloudflare's Node.js HTTP bridge.
// See https://developers.cloudflare.com/workers/runtime-apis/nodejs/http/
declare module "cloudflare:node" {
  import type { Server } from "node:http";

  export interface NodeHttpHandler {
    fetch(request: Request): Promise<Response>;
  }

  export function httpServerHandler(server: Server): NodeHttpHandler;
  export function httpServerHandler(options: { port: number }): NodeHttpHandler;
  export function handleAsNodeRequest(
    port: number,
    request: Request,
  ): Promise<Response>;
}
