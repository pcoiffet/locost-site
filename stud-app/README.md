# Le Stud (application)

Studio d'écoute servi par Cloudflare Pages, à part du site GitHub Pages.

- `public/` : lecteur et régie (`/admin/`).
- `functions/` : `tracks.json`, `prods/*`, `pochettes/*` lus depuis R2, API de la régie (`/admin/api/prods`).
- `lib/stud.js` : fonctions communes.

Réglages Cloudflare Pages : répertoire racine `stud-app`, dossier de sortie `public`, pas de commande de build, binding R2 `STUD`, secret `ADMIN_MDP`.

En local : `npx wrangler pages dev public --r2 STUD --binding ADMIN_MDP=test` depuis ce dossier.
