# buy-me-plane

Site vitrine statique, sans back-office, qui présente le miel, les confitures et les offres de saison que Paul vend. Un lien unique, partagé sur Slack et toujours à jour, remplace les longs messages.

**Conception complète : @docs/conception.md** — à relire avant toute fonctionnalité. En cas de doute entre le code et la conception, demander.

## Structure

```
index.html            structure fixe, en-tête, balises Open Graph, noindex
styles.css            tokens CSS (couleurs, typo, espacements) puis composants
app.js                lecture du JSON, rendu via <template>, ancres, dates de saison
products.json         tout le contenu variable (catégories, produits, formats)
products.schema.json  JSON Schema de products.json, pour l'éditeur
img/                  photos WebP (600 et 1200 px) + og-cover.jpg (1200 × 630)
docs/conception.md    conception (export du doc Claude Docs)
README.md             mettre à jour le catalogue, y compris depuis le téléphone
```

## Commandes

```bash
python3 -m http.server 8000             # sert le site sur http://localhost:8000 (fetch ne marche pas en file://)
python3 -m json.tool products.json >/dev/null && echo OK   # products.json lisible ; à passer avant tout commit
```

Pas de build ni de tests automatisés : la vérification, c'est le JSON valide puis le contrôle dans le navigateur à 360 px de large (console sans erreur, fiches, ancres, section de saison).

## Règles non négociables

- Aucun framework, aucune dépendance, aucune étape de build, aucune bibliothèque externe ni CDN.
- Tout le contenu variable vit dans `products.json` : jamais de produit ni de prix en dur dans le HTML ou le JS.
- La page tolère les erreurs du JSON (édité sur github.com, sans validation) : un produit invalide est ignoré avec un `console.warn` ; un JSON illisible affiche « Catalogue momentanément indisponible ».
- Le stock s'affiche en statuts (`dispo`, `bientot-epuise`, `epuise`, `sur-demande`), jamais en quantités ; chaque badge porte un mot, pas seulement une couleur.
- Le prix au kilo est calculé, jamais saisi ; les montants passent par `Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })`.
- Les dates de saison se comparent en heure de Paris : `new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })` contre `seasonal.until` (inclus).
- Un clic sur une carte (un `<button>`) ouvre le volet du produit, un `<dialog>` modal natif ; l'`id` du produit sert d'ancre (`#miel-acacia` ouvre son volet).
- Mobile first : conçu à 360 px, zones tactiles ≥ 44 × 44 px, texte ≥ 16 px, contraste WCAG AA, focus visible, `prefers-reduced-motion` respecté.
- `<meta name="robots" content="noindex">` et pas de `robots.txt` ; l'aperçu Slack ne vient que des balises Open Graph statiques d'`index.html`.
- Le site affiche, il ne vend pas : ni paiement, ni formulaire, ni infos de remise. Le panier (décision du 02/12/2026) ne fait que composer un message à copier et à m'envoyer ; il reste dans le `localStorage` du visiteur. Aucun numéro de téléphone ni système de contact sur le site ni dans le repo (décision du 26/11/2026, qui remplace la conception sur ce point).
- Les choix marqués « proposé » dans la conception ne sont pas acquis : les faire valider avant de les figer.
- Git : commits directs sur `main`, sans branche ni PR ; chaque commit sur `main` publie le site. Cette règle prime sur la convention branches/PR du bloc dogu ci-dessous et de `.claude/rules/git-commits.md`.

<!-- dogu:claude-md -->
## Conventions

- Code et identifiants en anglais ; doc, commits et issues en français.
- Compte GitHub : **POWLAIR**. Commits, push et PR se font avec ce compte : identité git locale `POWLAIR <114736502+POWLAIR@users.noreply.github.com>`, jamais l'adresse du `~/.gitconfig` global. Vérifier `git config user.email` et `gh auth status` avant de pousser.
- Branches `<type>/<issue>-<slug>`, Conventional Commits en français, une PR par issue avec `Closes #N`.
<!-- /dogu:claude-md -->

## Phase en cours

MVP : étapes 1 à 7 du plan de réalisation, une première version en ligne sur GitHub Pages avant les maquettes. Critère de fin : le lien est partagé avec le catalogue de Noël, bien avant le 11 décembre 2026. Ensuite : maquettes avec les skills de design (étapes 8 et 9).
