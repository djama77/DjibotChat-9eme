# Préparation OAuth 2.1 pour la connexion ChatGPT

## État de préparation

- Endpoint MCP : https://djibotchat-9eme-app.vercel.app/api/mcp
- Transport : MCP Streamable HTTP stateless
- Authentification initiale : Bearer statique via `MCP_API_TOKEN`
- Branche de travail : `feat/chatgpt-mcp-oauth-readiness`
- PR : https://github.com/djama77/DjibotChat-9eme/pull/25

ChatGPT exige une authentification OAuth conforme pour un serveur MCP protégé : Protected Resource Metadata (RFC 9728), Authorization Code + PKCE S256, propagation de `resource`, audience adaptée, vérification du JWT et inscription client (CIMD ou DCR). Référence : https://developers.openai.com/plugins/build/auth

## Code ajouté dans cette PR (préliminaire)

- `vercel-app/lib/mcp-oauth.ts` : vérification access token RS256 via JWKS, claims issuer/audience/expiration/nbf et scope requis.
- `vercel-app/app/.well-known/oauth-protected-resource/route.ts` : métadonnées RFC 9728.
- `vercel-app/app/api/mcp/route.ts` : mode OAuth si les variables OAuth sont configurées; sinon le mode Bearer statique existant demeure.
- Les outils documentaires MCP demeurent en lecture seule.

**Ce code n'est pas encore validé par build/tests ni par un tenant Auth0 réel. Ne pas déployer en production ni fusionner avant validation.** Le code ne crée pas le serveur d'autorisation: Auth0 demeure responsable du login, consentement, PKCE et émission/renouvellement des tokens.

## Configuration Vercel Preview requise

Définir en tant que variables sensibles, sans les committer :

- `MCP_PUBLIC_URL` : URI de ressource exacte, ex. `https://djibotchat-9eme-app.vercel.app/api/mcp`
- `MCP_OAUTH_ISSUER` : issuer Auth0 exact (incluant le slash terminal s'il figure dans le claim `iss`)
- `MCP_OAUTH_AUDIENCE` : identifiant API configuré chez Auth0, identique au claim `aud`
- `MCP_OAUTH_REQUIRED_SCOPE` : scope attendu, par défaut `mcp:read`

Le mode OAuth s'active seulement lorsque issuer et audience sont renseignés. En leur absence, l'endpoint utilise le mécanisme historique `MCP_API_TOKEN`. Il faut donc tester explicitement que Preview a bien les variables OAuth configurées pour éviter de confondre les deux modes.

## Fournisseur candidat — Auth0

Auth0 reste un candidat technique, pas un tenant créé ni connecté. La configuration doit confirmer le profil RFC 8707 resource/audience, les scopes, l’API Identifier, la compatibilité CIMD/DCR et la redirect URI ChatGPT exacte. Supabase Auth n'est pas retenu pour l'instant tant que la liaison de l'audience au paramètre resource n'est pas démontrée.

Références :
- OpenAI OAuth MCP : https://developers.openai.com/plugins/build/auth
- Auth0 CIMD : https://auth0.com/blog/registering-mcp-clients-with-cimd/
- Auth0 Resource Parameter Compatibility : https://support.auth0.com/center/s/article/mcp-audience-error-with-auth0
- Auth0 pricing : https://auth0.com/fr/pricing

## Tests bloquants avant fusion

- `npm run lint` et `npm test` dans `vercel-app`, puis `npm run build`.
- Tests JWT: signature valide/invalid, issuer erroné, audience erronée, token expiré, scope absent, kid inconnu.
- GET sur `/.well-known/oauth-protected-resource` doit exposer les métadonnées configurées.
- 401 doit inclure `WWW-Authenticate` avec `resource_metadata`.
- MCP Inspector: initialize, tools/list, tools/call; appels non authentifiés refusés.
- Test Preview avec Auth0 réel puis essai de connexion depuis ChatGPT web et espace éligible.
- Aucun déploiement production ni fusion automatique avant ces vérifications.

## Limite ChatGPT

L’ajout des serveurs MCP personnalisés dépend de l’offre ChatGPT et des autorisations de l’espace de travail. Référence : https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
