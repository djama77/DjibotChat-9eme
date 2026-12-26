import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const resource = process.env.MCP_PUBLIC_URL?.trim();
  const issuer = process.env.MCP_OAUTH_ISSUER?.trim();
  const scope = process.env.MCP_OAUTH_REQUIRED_SCOPE?.trim() || "mcp:read";
  if (!resource || !issuer) {
    return NextResponse.json({ error: "OAuth MCP metadata is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({
    resource,
    authorization_servers: [issuer],
    scopes_supported: [scope],
    bearer_methods_supported: ["header"],
    resource_documentation: "https://github.com/djama77/DjibotChat-9eme/blob/main/docs/MCP_OAUTH_CHATGPT_READINESS.md"
  }, { headers: { "Cache-Control": "public, max-age=300" } });
}
