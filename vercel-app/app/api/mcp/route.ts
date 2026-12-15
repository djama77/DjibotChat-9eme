import { NextResponse } from "next/server";
import { MCP_PROTOCOL_VERSION, MCP_SERVER_INFO, MCP_TOOLS, executeMcpTool } from "../../../lib/mcp-server.ts";
import { verifyMcpAccessToken } from "../../../lib/mcp-oauth.ts";

export const runtime = "nodejs";
export const maxDuration = 60;

type RpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

function rpcResult(id: string | number | null | undefined, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, result }, { headers: { "Cache-Control": "no-store" } });
}
function rpcError(id: string | number | null | undefined, code: number, message: string) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  return NextResponse.json({
    name: MCP_SERVER_INFO.name,
    version: MCP_SERVER_INFO.version,
    transport: "MCP Streamable HTTP (stateless JSON responses)",
    endpoint: "/api/mcp",
    authentication: process.env.MCP_OAUTH_ISSUER ? "OAuth 2.0 access token" : "Bearer token required",
    protocolVersion: MCP_PROTOCOL_VERSION
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const oauthConfigured = Boolean(process.env.MCP_OAUTH_ISSUER?.trim() && process.env.MCP_OAUTH_AUDIENCE?.trim());

  if (oauthConfigured) {
    const valid = await verifyMcpAccessToken(token);
    if (!valid) {
      const metadataUrl = new URL("/.well-known/oauth-protected-resource", request.url).toString();
      return NextResponse.json({ error: "Unauthorized" }, {
        status: 401,
        headers: {
          "Cache-Control": "no-store",
          "WWW-Authenticate": `Bearer resource_metadata="${metadataUrl}", scope="${process.env.MCP_OAUTH_REQUIRED_SCOPE?.trim() || "mcp:read"}"`
        }
      });
    }
  } else {
    const expectedToken = process.env.MCP_API_TOKEN?.trim();
    if (!expectedToken) return NextResponse.json({ error: "MCP_API_TOKEN is not configured." }, { status: 503 });
    if (!token || token.length !== expectedToken.length || !timingSafeEqual(token, expectedToken)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let rpc: RpcRequest;
  try {
    rpc = await request.json() as RpcRequest;
  } catch {
    return rpcError(null, -32700, "Parse error");
  }
  if (rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") return rpcError(rpc.id, -32600, "Invalid Request");

  if (rpc.method === "initialize") {
    return rpcResult(rpc.id, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: { tools: { listChanged: false } },
      serverInfo: MCP_SERVER_INFO,
      instructions: "Serveur documentaire scolaire CRIPEN Djibouti 9e année. Cite toujours le titre du document, le type de source et page_pdf. Ne prétends jamais qu'un sujet officiel est un corrigé officiel."
    });
  }
  if (rpc.method === "notifications/initialized" || rpc.method === "notifications/cancelled") return new Response(null, { status: 202 });
  if (rpc.method === "ping") return rpcResult(rpc.id, {});
  if (rpc.method === "tools/list") return rpcResult(rpc.id, { tools: MCP_TOOLS });
  if (rpc.method === "tools/call") {
    const params = rpc.params ?? {};
    const name = params.name;
    if (typeof name !== "string") return rpcError(rpc.id, -32602, "Missing tool name");
    try {
      const data = await executeMcpTool(name, params.arguments);
      return rpcResult(rpc.id, { content: [{ type: "text", text: JSON.stringify(data) }], isError: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Tool execution failed";
      return rpcResult(rpc.id, { content: [{ type: "text", text: message }], isError: true });
    }
  }
  if (rpc.method === "resources/list") return rpcResult(rpc.id, { resources: [] });
  return rpcError(rpc.id, -32601, "Method not found");
}

function timingSafeEqual(left: string, right: string): boolean {
  let difference = left.length ^ right.length;
  const max = Math.max(left.length, right.length);
  for (let i = 0; i < max; i++) difference |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  return difference === 0;
}
