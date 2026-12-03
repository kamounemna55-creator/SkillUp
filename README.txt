SKILLUP
Plateforme pédagogique de 3e année de Licence GLSI à l’Institut International de Technologie (IIT).

MEMBRES DU BINÔME
Membre 1  ______________________________
Membre 2  ______________________________

DESCRIPTION
SkillUp permet de rechercher des livres, de sauvegarder des ressources et de planifier ses révisions. Les statistiques du tableau de bord sont calculées à partir des favoris et des tâches du navigateur.

TECHNOLOGIES
React 19, Vite, JavaScript et JSX, React Router DOM, Lucide React, CSS responsive, Fetch API et localStorage. L’assistant utilise Axios, Node.js, Express, CORS, react-markdown et remark-breaks. Concurrently lance les deux serveurs depuis la racine.

INSTALLATION ET LANCEMENT DEPUIS CMD
Utilisez Node.js 20.19+ sur la branche 20, ou Node.js 22.12+.

cd /d "%USERPROFILE%\Documents\react"
npm install
npm run dev

Ouvrez l’adresse affichée par Vite, généralement http://localhost:5173. npm run dev démarre Vite et l’API Express sur le port local 3001.

Pour lancer les processus séparément, utilisez npm run dev:frontend et npm run dev:backend dans deux fenêtres CMD.

Pour compiler les fichiers dans dist et les prévisualiser, lancez ces commandes. Gardez le backend démarré dans une autre fenêtre pour utiliser l’assistant.
npm run build
npm run preview

ARCHITECTURE
src/main.jsx      Point d’entrée React et configuration du routeur.
src/App.jsx       Routes, favoris, tâches et notifications partagées.
src/components   Navigation, cartes, formulaire de révision et états d’interface réutilisables.
src/pages        Tableau de bord, catalogue, détails, favoris, révisions, assistant et page 404.
src/services     Accès à Open Library et client Axios de l’assistant.
src/hooks        Persistance locale et suivi des requêtes annulables.
src/styles       Styles communs, mise en page et styles des modules.
src/utils        Dates et statistiques des révisions.
src/assets       Identité graphique de SkillUp.
backend          API Express et connexion authentifiée au fournisseur d’IA.

MODULES
/                 Tableau de bord, statistiques, progression, échéances et raccourcis.
/ressources       Catalogue filtrable avec recherche de livres et pagination.
/ressources/:id   Fiche du livre, bibliographie, lien source et gestion du favori.
/favoris          Livres sauvegardés, consultation et retrait des favoris.
/revisions        Création, modification, suppression, filtres, tri, retards et progression.
/assistant        Conversation pédagogique, historique de session et état du fournisseur IA.
Une page 404 permet de revenir à l’accueil depuis une adresse inconnue.

OPEN LIBRARY
Documentation publique  https://openlibrary.org/developers/api
La recherche utilise /search.json et les fiches /works/{id}.json, complétées par les métadonnées de recherche. Les couvertures proviennent de covers.openlibrary.org. L’accès au catalogue nécessite une connexion Internet. Les favoris et les tâches restent enregistrés dans le navigateur.

ASSISTANT IA
Échanges entre AssistantIA.jsx, le client Axios, le proxy Vite, Express et l’API cloud autorisée. Le navigateur utilise uniquement /api/assistant. Express valide la question et son contexte, ajoute la consigne pédagogique, puis appelle le fournisseur en HTTPS.

GET /api/assistant/status indique si Express répond, si une configuration est présente et le résultat récent d’un appel s’il existe. Avec CONFIG_MISSING, le champ missing énumère uniquement les noms des paramètres manquants. POST /api/assistant/check effectue une courte génération réelle sur demande. POST /api/assistant/chat répond à une question avec le contexte récent de la conversation. Seule une génération réussie donne le statut « Service opérationnel ». Après cinq minutes, le serveur considère la vérification comme expirée.

Les questions sont limitées à 1 600 caractères. L’assistant peut joindre jusqu’à six échanges précédents dans une limite de 20 000 caractères. La conversation reste dans le stockage de session de l’onglet. Le bouton « Nouvelle conversation » l’efface. Les réponses Markdown sont rendues en texte, titres, listes et code. Les liens sont affichés en texte et les images distantes sont ignorées.

CONFIGURATION CLOUD PAR L’ÉTABLISSEMENT
Le modèle cloud traite les questions sur un serveur distant et nécessite Internet ainsi qu’une clé autorisée. Un modèle local s’exécute sur la machine de l’utilisateur. SkillUp utilise une API cloud.

SkillUp est préconfiguré pour Z.ai et son modèle texte GLM-4.7-Flash. Le tarif officiel indique un coût nul pour les entrées et les sorties de ce modèle. Consultez les quotas exacts du compte dans Rate Limits. En cas de limite atteinte, réessayez plus tard. Le profil Z.ai utilise uniquement le modèle gratuit sélectionné sur la route API standard.
https://docs.z.ai/guides/overview/pricing
https://z.ai/manage-apikey/rate-limits

Pour un compte utilisé par une personne de moins de 18 ans, Z.ai demande l’accord de son parent ou tuteur. Utilisez cette configuration dans le cadre approuvé par l’établissement. Les questions et le contexte sont transmis au fournisseur pour générer la réponse.
https://chat.z.ai/legal-agreement/terms-of-service
https://chat.z.ai/legal-agreement/privacy-policy

La configuration privée se trouve dans backend/.env. Sur une autre copie du projet, créez ce fichier depuis la racine avec CMD en conservant tout fichier déjà présent.
if not exist backend\.env copy backend\.env.example backend\.env

AI_PROVIDER        zai
AI_API_URL         https://api.z.ai/api/paas/v4/chat/completions
AI_MODEL           glm-4.7-flash
AI_API_KEY         Le seul champ obligatoire à renseigner. Utilisez une clé API standard émise par Z.ai.
ASSISTANT_ALLOWED_ORIGINS  Facultatif. Laissez vide avec le proxy Vite local. Séparez les origines supplémentaires par des virgules.

1. Créez un compte Z.ai autorisé ou connectez-vous à celui utilisé pour le projet.
2. Ouvrez https://z.ai/manage-apikey/apikey-list et créez une Standard API Key. Pour ce modèle gratuit, utilisez le compte sans souscrire de Coding Plan ni acheter de crédits.
3. Copiez la clé dans la ligne active AI_API_KEY= de backend/.env. Gardez-la privée.
4. Redémarrez le backend, puis choisissez « Vérifier le service » dans SkillUp. Le statut « Service opérationnel » signifie que le modèle a répondu.

Express transmet la clé dans l’en-tête Authorization et utilise max_tokens pour Z.ai. Le statut « Service à vérifier » indique que la clé est présente. Le bouton de vérification effectue une vraie requête avec le modèle sélectionné.
https://docs.z.ai/guides/overview/quick-start
https://docs.z.ai/api-reference/llm/chat-completion

La règle .gitignore exclut backend/.env et autorise le partage de backend/.env.example. Dans un dépôt Git, git check-ignore -v -- backend/.env confirme l’exclusion d’un fichier non suivi. Gardez toute configuration privée hors des archives à rendre et du frontend.

TESTS DE L’ASSISTANT
npm run build
npm run test:assistant
La compilation et les sept tests Express ont réussi. Les tests Express utilisent un transport isolé pour vérifier notamment la validation, la route et le modèle Z.ai, les erreurs de quota, le filtrage et la protection de la clé. La route officielle de Z.ai a répondu HTTP 401 à une requête de contrôle sans clé. La génération cloud reste à vérifier avec la clé API Z.ai autorisée.

Dans Chrome, le proxy Vite a transmis les requêtes à Express et l’interface a indiqué que seul AI_API_KEY manquait. Sans clé active, la demande s’arrête côté backend, la conversation reste sans réponse et le fichier backend/.env est inaccessible en HTTP.
