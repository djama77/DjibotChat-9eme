# Préparation OAuth 2.1 pour la connexion ChatGPT

## État de préparation

- Endpoint MCP de production : https://djibotchat-9eme-app.vercel.app/api/mcp
- Transport MCP : Streamable HTTP stateless
- Authentification actuellement déployée : secret statique MCP_API_TOKEN en Bearer
- État : **non compatible OAuth ChatGPT en l'état**. Le secret statique ne remplace pas un serveur d'autorisation OAuth 2.1.

ChatGPT exige une authentification OAuth 2.1 conforme pour un serveur MCP protégé. Les exigences OpenAI comprennent la découverte des métadonnées du serveur de ressources protégé, un serveur d'autorisation, Authorization Code avec PKCE S256, la propagation du paramètre `resource`, une audience de jeton correspondant au serveur MCP, la validation de signature/issuer/audience/expiration/scopes, ainsi que l'identification du client CIMD ou DCR. Référence : https://developers.openai.com/plugins/build/auth

## Fournisseur candidat privilégié — Auth0

Auth0 paraît être une piste plus pertinente que Supabase Auth pour ce serveur MCP : sa documentation indique que le profil de compatibilité du paramètre RFC 8707 `resource` permet de traiter l'indicateur de ressource comme audience API. Auth0 documente également CIMD, OAuth Authorization Code + PKCE, et les éléments requis pour protéger un MCP. L'offre Free officielle affiche un coût de 0 USD/mois avec jusqu'à 25 000 utilisateurs actifs mensuels (certaines fonctions, par exemple domaine personnalisé, peuvent demander vérification de carte).

Références :
- Exigence OpenAI sur `resource`/audience et PKCE : https://developers.openai.com/plugins/build/auth
- Auth0 MCP + CIMD : https://auth0.com/blog/registering-mcp-clients-with-cimd-in-auth0/
- Auth0 Resource Parameter Compatibility Profile : https://support.auth0.com/center/s/article/mcp-audience-error-with-auth0
- Tarification officielle Auth0 : https://auth0.com/fr/pricing

**Réserve:** Auth0 est retenu comme candidat de travail, pas encore connecté ni testé. La configuration doit être créée dans le tenant Auth0 (API Identifier correspondant à l'URI MCP, application/client, profil `resource`, scopes et redirect URI ChatGPT exacte). Il faudra confirmer le mécanisme de client registration adapté dans le panneau ChatGPT et valider le jeton émis avant d'intégrer le code. Supabase Auth reste écarté pour cette mise en œuvre tant que son émission d'audience resource-bound n'est pas confirmée.

## Architecture cible

1. **Serveur d'autorisation (IdP)** : fournisseur OAuth compatible, à sélectionner et configurer.
2. **Serveur MCP DjibotChat** : valide chaque access token selon les clés JWKS et les claims de l'IdP, l'audience exacte du serveur, la date d'expiration et les scopes requis.
3. **Découverte MCP** : publier les métadonnées RFC 9728 du serveur de ressources protégées (/.well-known/oauth-protected-resource) et fournir le challenge WWW-Authenticate sur les réponses 401.
4. **Flux client ChatGPT** : Authorization Code + PKCE S256, propagation du paramètre resource, redirect URI ChatGPT autorisée à l'identique, et renouvellement par refresh token.
5. **Outils** : garder search_cripen_documents et list_cripen_resources strictement en lecture seule et déclarer leurs annotations MCP de sécurité.

## Pré-requis bloquant

Le code OAuth ne doit pas être bricolé avec un token statique ni un faux endpoint d'autorisation. Avant l'implémentation, il faut choisir/configurer le fournisseur et obtenir son issuer URL, ses discovery metadata, son JWKS, ses paramètres client, les scopes et le mécanisme de refresh/offline access. La compatibilité de l'audience et du paramètre `resource` doit être démontrée par les tests du fournisseur.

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
