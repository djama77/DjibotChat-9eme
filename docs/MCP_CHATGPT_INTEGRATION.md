# Serveur MCP ChatGPT — DjibotChat-9eme

## État
Cette intégration fournit un endpoint MCP Streamable HTTP stateless sous /api/mcp. Elle expose la recherche textuelle dans les guides PDF de 9e année disponibles et les annales BEF PDF listées dans annales.ts. Les documents DOC/DOCX ne sont pas encore exposés par ce endpoint.

## Outils
- search_cripen_documents: recherche de passages dans les ressources PDF avec filtres matière, type de source, année et top_k. Retourne extraits et page PDF.
- list_cripen_resources: inventaire des ressources PDF accessibles, leurs titres, types, matières, années et URL.

Le moteur de classement est le module existant BM25 lib/retrieval.ts. Les PDF sont téléchargés à la demande, mis en cache par URL au sein de l'instance, puis analysés avec pdf-parse. Les pages citées correspondent à la pagination PDF extraite, pas nécessairement à la pagination imprimée.

## Configuration Vercel (version actuelle)
1. Configurer MCP_API_TOKEN comme variable d'environnement Vercel (Production et Preview selon le besoin). Créer un secret long et aléatoire; ne pas le committer.
2. Déployer le projet en utilisant vercel-app comme Root Directory.
3. Endpoint MCP : https://<domaine-vercel>/api/mcp.
4. GET sur l'endpoint renvoie un manifeste de diagnostic non sensible. POST nécessite Authorization: Bearer <MCP_API_TOKEN>.

Si le token n'est pas configuré, POST répond 503; sans token valide, 401. Cette authentification est destinée aux tests techniques et aux appels MCP pouvant injecter un Bearer secret.

## Compatibilité ChatGPT — statut OAuth requis
Le serveur actuel ne doit pas être présenté comme prêt pour la connexion ChatGPT authentifiée : ChatGPT exige OAuth 2.1 conforme pour un serveur MCP protégé. Le Bearer statique MCP_API_TOKEN ne remplace pas un serveur d'autorisation OAuth. Le serveur doit disposer d'un fournisseur d'identité configuré, d'une découverte de ressources protégées (RFC 9728), du flux Authorization Code + PKCE S256, de la validation des jetons (signature, issuer, audience, expiration, scopes) et du mécanisme client CIMD ou DCR adéquat.

Les exigences et la checklist sont consignées dans docs/MCP_OAUTH_CHATGPT_READINESS.md. L'implémentation OAuth dépend du choix et de la configuration de l'IdP; aucun endpoint OAuth factice ne doit être ajouté et aucun secret ne doit être committé.

La connexion à un MCP personnalisé ChatGPT est disponible selon le plan et les permissions du compte/espace de travail, sur ChatGPT web. Elle ne s'effectue pas automatiquement par le seul déploiement Vercel.

## Protocole pris en charge
MCP JSON-RPC 2.0: initialize, notifications/initialized, ping, tools/list, tools/call. Transport stateless, réponses JSON pour les appels POST. Les notifications retournent HTTP 202. La prise en charge SSE/session n'est pas implémentée dans cette première version.

## Tests
Tests unitaires du catalogue, du filtrage de matière et de la validation des outils : npm test. Les appels réseau réels aux PDF et le test authentifié du endpoint doivent être validés dans l'environnement Preview. La validation ChatGPT nécessite le fournisseur OAuth configuré et un workspace éligible.
