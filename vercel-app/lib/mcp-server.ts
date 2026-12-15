import pdf from "pdf-parse";
import { CRIPEN_ANNales } from "../annales.ts";
import { rankDocuments, type SearchDocument } from "./retrieval.ts";

export const MCP_SERVER_INFO = { name: "djibotchat-9eme-cripen", version: "0.1.0" };
export const MCP_PROTOCOL_VERSION = "2025-03-26";

export const MCP_TOOLS = [
  {
    name: "search_cripen_documents",
    description: "Recherche des passages dans les guides PDF CRIPEN de 9e année et dans les annales BEF PDF disponibles. Retourne des extraits, le nom du document, la page PDF, le type de source et son URL. Ne présente pas un sujet officiel comme un corrigé officiel.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Question, notion ou énoncé à rechercher." },
        subject: { type: "string", enum: ["Toutes les matières", "Mathématiques", "SVT", "Physique-Chimie", "Français", "Informatique", "Arabe"], description: "Matière à filtrer." },
        source_type: { type: "string", enum: ["all", "guide", "official_subject", "official_correction"], description: "Type de document à privilégier ou filtrer." },
        year: { type: "string", enum: ["all", "2024", "2025"], description: "Session BEF à filtrer. Les guides ne sont pas filtrés par année." },
        top_k: { type: "integer", minimum: 1, maximum: 5, description: "Nombre maximal d'extraits (par défaut 5)." }
      },
      required: ["query"]
    }
  },
  {
    name: "list_cripen_resources",
    description: "Liste les ressources documentaires PDF accessibles par DjibotChat-9eme, leurs matières, catégories, années et liens. Sert à connaître les limites réelles du corpus exposé par MCP.",
    inputSchema: {
      type: "object",
      properties: {
        subject: { type: "string", enum: ["Toutes les matières", "Mathématiques", "SVT", "Physique-Chimie", "Français", "Informatique", "Arabe"] }
      }
    }
  }
] as const;

type Guide = { title: string; subjects: string[]; url: string; sourceKind: "guide" };
const GUIDES: Guide[] = [
  { title: "Guide officiel arabe 9e CRIPEN 2022-2023", subjects: ["Arabe"], url: "https://education.dj/portail/metier/guides/9eme/arabe.pdf", sourceKind: "guide" },
  { title: "Guide de mathématiques 9e année", subjects: ["Mathématiques"], url: "https://raw.githubusercontent.com/djama77/DjibotChat-9eme/vercel-deploy/math9eme.pdf", sourceKind: "guide" },
  { title: "Guide SVT 9e année", subjects: ["SVT"], url: "https://raw.githubusercontent.com/djama77/DjibotChat-9eme/vercel-deploy/svt.pdf", sourceKind: "guide" },
  { title: "Guide Physique-Chimie 9e année", subjects: ["Physique-Chimie"], url: "https://raw.githubusercontent.com/djama77/DjibotChat-9eme/vercel-deploy/pc%281%29.pdf", sourceKind: "guide" },
  { title: "Guide Français 9e année", subjects: ["Français"], url: "https://raw.githubusercontent.com/djama77/DjibotChat-9eme/vercel-deploy/fr.pdf", sourceKind: "guide" },
  { title: "Guide Informatique 9e année", subjects: ["Informatique"], url: "https://raw.githubusercontent.com/djama77/DjibotChat-9eme/vercel-deploy/infos.pdf", sourceKind: "guide" }
];

type Resource = { title: string; subjects: string[]; url: string; sourceKind: "guide" | "official_subject" | "official_correction"; year?: string };
const PDF_ANNALES: Resource[] = CRIPEN_ANNales.filter((item) => item.format === "pdf").map((item) => ({
  title: item.title,
  subjects: item.subjects,
  url: item.url,
  sourceKind: item.kind === "Correction officielle" ? "official_correction" : "official_subject",
  year: item.year
}));
const RESOURCES: Resource[] = [...GUIDES, ...PDF_ANNALES];
const documentCache = new Map<string, Promise<SearchDocument[]>>();

function makeChunks(text: string, resource: Resource): SearchDocument[] {
  const pages = text.split("\f");
  const out: SearchDocument[] = [];
  pages.forEach((pageText, index) => {
    const clean = pageText.replace(/\s+/g, " ").trim();
    for (let start = 0; start < clean.length; start += 850) {
      const piece = clean.slice(start, start + 1000).trim();
      if (!piece) continue;
      out.push({
        filename: resource.title,
        page: index + 1,
        text: piece,
        url: resource.url,
        sourceKind: resource.sourceKind,
        subjects: resource.subjects,
        ...(resource.year ? { year: resource.year } : {})
      });
    }
  });
  return out;
}

async function loadResource(resource: Resource): Promise<SearchDocument[]> {
  let cached = documentCache.get(resource.url);
  if (!cached) {
    cached = (async () => {
      const response = await fetch(resource.url, { signal: AbortSignal.timeout(18000) });
      if (!response.ok) throw new Error("Document indisponible (HTTP " + response.status + "): " + resource.title);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.byteLength > 12 * 1024 * 1024) throw new Error("Document trop volumineux pour la recherche MCP: " + resource.title);
      const parsed = await pdf(bytes);
      if (!parsed.text.trim()) throw new Error("PDF sans couche texte exploitable (OCR nécessaire): " + resource.title);
      return makeChunks(parsed.text, resource);
    })();
    documentCache.set(resource.url, cached);
    cached.catch(() => documentCache.delete(resource.url));
  }
  return cached;
}

export function listResources(subject = "Toutes les matières") {
  return RESOURCES.filter((resource) => subject === "Toutes les matières" || resource.subjects.includes(subject))
    .map(({ title, subjects, url, sourceKind, year }) => ({ title, subjects, url, source_type: sourceKind, ...(year ? { year } : {}) }));
}

export async function searchCripenDocuments(input: {
  query: string; subject?: string; source_type?: string; year?: string; top_k?: number;
}) {
  const query = input.query.trim().slice(0, 2000);
  if (!query) throw new Error("La requête de recherche ne peut pas être vide.");
  const subject = input.subject ?? "Toutes les matières";
  const sourceType = input.source_type ?? "all";
  const year = input.year ?? "all";
  const chosen = RESOURCES.filter((resource) =>
    (subject === "Toutes les matières" || resource.subjects.includes(subject)) &&
    (sourceType === "all" || resource.sourceKind === sourceType) &&
    (!resource.year || year === "all" || resource.year === year)
  );
  const settled = await Promise.allSettled(chosen.map(loadResource));
  const documents: SearchDocument[] = [];
  const warnings: string[] = [];
  settled.forEach((result, index) => {
    if (result.status === "fulfilled") documents.push(...result.value);
    else warnings.push(chosen[index].title + ": " + (result.reason instanceof Error ? result.reason.message : "chargement échoué"));
  });
  const ranked = rankDocuments(documents, query, subject, year === "all" ? "Toutes les sessions" : year, Math.min(Math.max(input.top_k ?? 5, 1), 5))
    .filter((document) => sourceType === "all" || document.sourceKind === sourceType);
  return {
    query,
    subject,
    results: ranked.map((item) => ({
      title: item.filename,
      page_pdf: item.page,
      source_type: item.sourceKind ?? "guide",
      year: item.year ?? null,
      url: item.url ?? null,
      score: Number(item.score.toFixed(4)),
      excerpt: item.text
    })),
    warnings,
    note: "page_pdf est le numéro de page extrait du PDF; il ne garantit pas la pagination imprimée. Un extrait d'un sujet officiel n'est pas un corrigé."
  };
}

export async function executeMcpTool(name: string, args: unknown) {
  const input = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
  if (name === "list_cripen_resources") {
    const subject = typeof input.subject === "string" ? input.subject : "Toutes les matières";
    return { resources: listResources(subject), count: listResources(subject).length };
  }
  if (name === "search_cripen_documents") {
    if (typeof input.query !== "string") throw new Error("Le paramètre query (texte) est obligatoire.");
    const subject = typeof input.subject === "string" ? input.subject : undefined;
    const sourceType = typeof input.source_type === "string" ? input.source_type : undefined;
    const year = typeof input.year === "string" ? input.year : undefined;
    const topK = typeof input.top_k === "number" ? input.top_k : undefined;
    return searchCripenDocuments({ query: input.query, subject, source_type: sourceType, year, top_k: topK });
  }
  throw new Error("Outil MCP inconnu: " + name);
}
