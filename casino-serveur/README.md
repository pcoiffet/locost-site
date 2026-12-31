# Serveur de positions de La Saline

Répète à chaque joueur où sont les autres. Aucun sel, aucune carte ici : l'argent reste dans Supabase.

Mise en ligne (Cloudflare, offre gratuite) : Workers & Pages, Create, importer ce dépôt, répertoire racine `casino-serveur`, commande de déploiement `npx wrangler deploy`, aucun build.
Ensuite, mettre l'adresse obtenue (`wss://la-saline.<compte>.workers.dev/salle`) dans `SERVEUR` de `casino/js/reseau.js` et incrémenter son `?v=`.

Le format des messages est dans `casino/js/messages.js`, partagé par la page et le serveur.
