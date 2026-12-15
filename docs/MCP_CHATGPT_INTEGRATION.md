# Serveur MCP ChatGPT — DjibotChat-9eme

## État
Cette intégration fournit un endpoint MCP Streamable HTTP stateless sous `/api/mcp`. Elle expose la recherche textuelle dans les guides PDF de 9e année disponibles et les annales BEF PDF listées dans `annales.ts`. Les documents DOC/DOCX ne sont pas encore exposés par ce endpoint.

## Outils
- `search_cripen_documents`: recherche de passages dans les ressources PDF avec filtres matière, type de source, année et top_k. Retourne extraits et page PDF.
- `list_cripen_resources`: inventaire des ressources PDF accessibles, leurs titres, types, matières, années et URL.

Le moteur de classement est le module existant BM25 `lib/retrieval.ts`. Les PDF sont téléchargés à la demande, mis en cache par URL au sein de l'instance, puis analysés avec pdf-parse. Les pages citées correspondent à la pagination PDF extraite, pas nécessairement à la pagination imprimée.

## Configuration Vercel
1. Configurer `MCP_API_TOKEN` comme variable d'environnement Vercel (Production et Preview selon le besoin). Créer un secret long et aléatoire; ne pas le committer.
2. Déployer le projet en utilisant `vercel-app` comme Root Directory.
3. Endpoint MCP : `https://<domaine-vercel>/api/mcp`.
4. GET sur l'endpoint renvoie un manifeste de diagnostic non sensible. POST nécessite `Authorization: Bearer <MCP_API_TOKEN>`.

Si le token n'est pas configuré, POST répond 503; sans token valide, 401.

## Connecter à ChatGPT
Dans un compte/espace de travail qui prend en charge les serveurs MCP personnalisés, ouvrir les paramètres d'applications/connecteurs, ajouter un serveur MCP distant, fournir l'URL HTTPS et le token Bearer via le mécanisme d'authentification demandé, puis vérifier les outils listés. L'interface de configuration ChatGPT varie selon les plans et les contrôles de l'espace de travail. Le serveur seul ne crée pas automatiquement une app connectée ChatGPT.

## Protocole pris en charge
MCP JSON-RPC 2.0: `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`. Transport stateless, réponses JSON pour les appels POST. Les notifications retournent HTTP 202. La prise en charge SSE/session n'est pas implémentée dans cette première version.

## Tests
Tests unitaires du catalogue, du filtrage de matière et de la validation des outils : `npm test`. Les appels réseau réels aux PDF et le test authentifié du endpoint doivent être validés dans l'environnement Preview.
