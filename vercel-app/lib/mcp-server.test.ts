import test from "node:test";
import assert from "node:assert/strict";
import { executeMcpTool, listResources } from "./mcp-server.ts";

test("MCP resource catalog contains subjects and official correction labels", () => {
  const resources = listResources();
  assert.ok(resources.length >= 10);
  assert.ok(resources.some((resource) => resource.subjects.includes("Arabe") && resource.source_type === "guide"));
  assert.ok(resources.some((resource) => resource.source_type === "official_correction" && resource.year === "2025"));
  assert.ok(resources.every((resource) => resource.url.startsWith("https://")));
});

test("MCP list resource tool filters by subject", async () => {
  const result = await executeMcpTool("list_cripen_resources", { subject: "Arabe" }) as { resources: Array<{subjects:string[]}>; count: number };
  assert.equal(result.count, result.resources.length);
  assert.ok(result.resources.length > 0);
  assert.ok(result.resources.every((resource) => resource.subjects.includes("Arabe")));
});

test("MCP rejects unknown tool and empty search", async () => {
  await assert.rejects(() => executeMcpTool("tool_missing", {}), /inconnu/);
  await assert.rejects(() => executeMcpTool("search_cripen_documents", { query: "   " }), /vide/);
});
