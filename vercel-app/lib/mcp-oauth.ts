import { createPublicKey, verify as verifySignature, type JsonWebKey } from "node:crypto";

type JwtHeader = { alg?: string; kid?: string; typ?: string };
type JwtPayload = { iss?: string; aud?: string | string[]; exp?: number; nbf?: number; scope?: string; permissions?: string[] };
type Jwk = JsonWebKey & { kid?: string; alg?: string; use?: string };
type Jwks = { keys?: Jwk[] };

let cachedJwks: { fetchedAt: number; keys: Jwk[] } | null = null;
const JWKS_CACHE_MS = 5 * 60 * 1000;

function decodeJson<T>(segment: string): T {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as T;
}

function audienceMatches(aud: JwtPayload["aud"], expected: string): boolean {
  return typeof aud === "string" ? aud === expected : Array.isArray(aud) && aud.includes(expected);
}

async function getJwks(issuer: string): Promise<Jwk[]> {
  if (cachedJwks && Date.now() - cachedJwks.fetchedAt < JWKS_CACHE_MS) return cachedJwks.keys;
  const response = await fetch(new URL(".well-known/jwks.json", issuer), { signal: AbortSignal.timeout(5000), cache: "no-store" });
  if (!response.ok) throw new Error("OAuth JWKS indisponible");
  const body = await response.json() as Jwks;
  if (!Array.isArray(body.keys) || body.keys.length === 0) throw new Error("JWKS sans clés");
  cachedJwks = { fetchedAt: Date.now(), keys: body.keys };
  return body.keys;
}

export async function verifyMcpAccessToken(token: string): Promise<boolean> {
  const issuer = process.env.MCP_OAUTH_ISSUER?.trim();
  const audience = process.env.MCP_OAUTH_AUDIENCE?.trim();
  const requiredScope = process.env.MCP_OAUTH_REQUIRED_SCOPE?.trim() || "mcp:read";
  if (!issuer || !audience || !token) return false;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const header = decodeJson<JwtHeader>(parts[0]);
    const payload = decodeJson<JwtPayload>(parts[1]);
    if (header.alg !== "RS256" || !header.kid) return false;
    if (payload.iss !== issuer || !audienceMatches(payload.aud, audience)) return false;
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== "number" || payload.exp <= now) return false;
    if (typeof payload.nbf === "number" && payload.nbf > now) return false;
    const scopes = typeof payload.scope === "string" ? payload.scope.split(/\\s+/) : [];
    if (!scopes.includes(requiredScope)) return false;

    const jwk = (await getJwks(issuer)).find((key) => key.kid === header.kid && key.kty === "RSA" && (!key.use || key.use === "sig"));
    if (!jwk) return false;
    const publicKey = createPublicKey({ key: jwk, format: "jwk" });
    const signed = Buffer.from(parts[0] + "." + parts[1], "utf8");
    const signature = Buffer.from(parts[2], "base64url");
    return verifySignature("RSA-SHA256", signed, publicKey, signature);
  } catch {
    return false;
  }
}
