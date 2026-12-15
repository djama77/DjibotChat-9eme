# Préparation OAuth 2.1 pour la connexion ChatGPT

## État de préparation

- Endpoint MCP de production : https://djibotchat-9eme-app.vercel.app/api/mcp
- Transport MCP : Streamable HTTP stateless
- Authentification actuellement déployée : secret statique MCP_API_TOKEN en Bearer
- État : **non compatible OAuth ChatGPT en l'état**. Le secret statique ne remplace pas un serveur d'autorisation OAuth 2.1.

ChatGPT exige une authentification OAuth 2.1 conforme pour un serveur MCP protégé. Les exigences de base documentées par OpenAI comprennent la découverte des métadonnées du serveur de ressources protégé, un serveur d'autorisation, le flux Authorization Code avec PKCE S256, la validation des jetons (signature, issuer, audience, expiration et scopes), ainsi que la prise en charge de l'identification du client CIMD ou DCR. Référence : https://developers.openai.com/plugins/build/auth

## Fournisseur étudié — Supabase Auth (candidat recommandé)

Supabase Auth constitue un candidat adapté au projet, car sa documentation officielle décrit un serveur OAuth 2.1/OIDC destiné aux intégrations MCP, avec Authorization Code + PKCE, découverte, JWKS et enregistrement dynamique des clients (DCR). La documentation indique que l'authentification MCP n'entraîne pas de frais distincts; les limites générales du plan Supabase et les éventuels coûts de projet restent à vérifier avant toute activation.

Références officielles :
- https://supabase.com/docs/guides/auth/oauth-server
- https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication

**Réserve importante :** Supabase est recommandé comme piste, pas comme intégration déjà validée. Avant de coder ou de déployer, il faut confirmer que la configuration choisie satisfait précisément les exigences ChatGPT/OpenAI : propagation du paramètre `resource`, audience du jeton correspondant à l'endpoint MCP, métadonnées exposant PKCE S256, mode d'authentification du token endpoint accepté par ChatGPT, DCR/CIMD, et redirect URI ChatGPT. La fonctionnalité OAuth 2.1 de Supabase est signalée comme Public Beta dans sa documentation produit.

## Architecture cible

1. **Serveur d'autorisation (IdP)** : Supabase Auth OAuth 2.1, une fois le projet et les paramètres de compatibilité confirmés.
2. **Serveur MCP DjibotChat** : valide chaque access token selon les clés JWKS et les claims de l'IdP, l'audience propre au serveur, la date d'expiration et les scopes requis.
3. **Découverte MCP** : publier les métadonnées RFC 9728 du serveur de ressources protégées (/.well-known/oauth-protected-resource) et fournir le challenge WWW-Authenticate sur les réponses 401.
4. **Flux client ChatGPT** : Authorization Code + PKCE S256, propagation du paramètre resource, redirect URI ChatGPT autorisée à l'identique, et renouvellement par refresh token.
5. **Outils** : garder search_cripen_documents et list_cripen_resources strictement en lecture seule et déclarer leurs annotations MCP de sécurité.

## Pré-requis bloquant

Le code OAuth ne doit pas être bricolé avec un token statique ni un faux endpoint d'autorisation. Avant l'implémentation, il faut sélectionner/configurer un fournisseur d'identité OAuth et disposer de son issuer URL, de sa discovery metadata, de son JWKS, de ses paramètres clients, des scopes et de la configuration refresh-token/offline access.

Aucune clé, valeur de secret, token, client secret ou donnée de connexion ne doit être committée dans Git. Les valeurs d'environnement doivent être stockées dans Vercel comme variables sensibles.

## Validation attendue avant fusion

- Tests automatisés des métadonnées OAuth et des validations token (token valide, issuer/audience erronés, expiré, scope manquant, signature invalide).
- Vérification MCP Inspector des méthodes initialize, tools/list, tools/call.
- Tests Preview avec l'IdP configuré et tests de connexion ChatGPT via l'interface web, si l'espace de travail/plan permet les MCP personnalisés.
- Confirmer que les requêtes sans authentification ne peuvent pas exécuter les outils.
- Déploiement Preview puis PR; pas de modification directe de main.

## Disponibilité ChatGPT

La documentation OpenAI précise que les connexions MCP personnalisées ChatGPT sont proposées sur le web pour les offres Business et Enterprise/Edu, selon les permissions de l'espace de travail. Le test/ajout ne peut donc pas être garanti pour un compte Free ou un espace de travail sans autorisations adéquates.

Références:
- https://developers.openai.com/plugins/build/auth
- https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
