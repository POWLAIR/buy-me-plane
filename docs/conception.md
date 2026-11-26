# buy-me-plane — Document de conception

25 nov. 2026 · Paul Claverie

Source : https://claude.ai/artifact/Wpz5H4KCSjmeGc8oau3N4X (Claude Docs, version de référence ; ce fichier en est l'export)

## Contexte et objectifs

buy-me-plane est un site vitrine statique, sans back-office, qui présente les produits que Paul vend : du miel et des confitures toute l'année selon le stock, plus des offres de saison comme les chocolats de Noël. Il remplace les longs messages Slack par un lien unique, toujours à jour.

Le site doit :

- montrer en un coup d'œil ce qui est disponible, et à quel prix ;
- donner des infos sur chaque produit : origine, goût, usages ;
- mettre en avant les offres temporaires avec leur date limite ;
- être pensé d'abord pour le mobile, là où le lien sera ouvert ;
- se mettre à jour en quelques minutes, sans serveur ni base de données.

Les choix marqués « proposé » dans ce document restent à valider.

## Périmètre

Le site affiche, il ne vend pas : la commande se fait en contactant Paul directement.

**Dans le périmètre**

- Catalogue par catégories, sur une seule page
- Fiches produit qui s'ouvrent, avec un lien direct par produit
- Statut de stock sur chaque produit
- Section saisonnière datée, masquée automatiquement après sa date de fin
- Grille de prix dégressive par catégorie
- Numéro de téléphone cliquable (appel, SMS)
- Aperçu soigné quand le lien est collé dans Slack

**Hors périmètre**

- Panier, commande en ligne, paiement
- Formulaire, compte client, message pré-rempli
- Back-office, serveur, base de données
- Infos de remise et de paiement
- Référencement sur Google

## Décisions clés

| Sujet | Décision |
| --- | --- |
| Public | Collègues et proches, via un lien partagé sur Slack ou par message |
| Contact | Numéro de téléphone (appel, SMS), sans message pré-rempli |
| Mise à jour | Un fichier `products.json` dans le repo, modifié à la main |
| Stock | Badges Dispo, Bientôt épuisé, Épuisé |
| Offres saisonnières | Section en tête de page, avec une date de fin et un masquage automatique |
| Contenu des fiches | Origine et producteur ; goût, texture, usages ; poids et prix au kilo |
| Structure | Une seule page, fiches dépliables, une ancre partageable par produit |
| Tarifs du miel | Grille dégressive portée par la catégorie, variétés mélangeables |
| Stack | HTML, CSS et JavaScript, sans framework ni étape de build |
| Hébergement | GitHub Pages, à l'adresse `powlair.github.io/buy-me-plane` |
| Photos | Photos actuelles, recadrées et optimisées |
| Design | Maquettes réalisées à part, avec des skills de design |
| Nom | buy-me-plane ; le site ne raconte pas l'histoire du nom |
| Remise et paiement | Non affichés sur le site |

## Catalogue

Le catalogue de départ mélange des produits permanents, vendus selon le stock, et des produits de saison. Les prix sont ceux du post Slack des commandes de Noël.

| Produit | Catégorie | Disponibilité | Formats et prix | Description |
| --- | --- | --- | --- | --- |
| Ballotin de guinettes | Chocolats artisanaux | Saison, commandes jusqu'au 11 décembre | 285 g (12-14 guinettes) : 16,50 € ; 431 g (20-22 guinettes) : 25 € | Cerises à la liqueur enrobées de chocolat |
| Ballotin assortiment | Chocolats artisanaux | Saison, commandes jusqu'au 11 décembre | 300 g : 13,50 € ; 500 g : 22,50 € | Truffes, orangettes, rochers, guinettes |
| Miel d'acacia | Miel | Permanent, selon stock | Pot de 500 g, grille du miel | Doux, liquide |
| Miel de fleurs | Miel | Permanent, selon stock | Pot de 500 g, grille du miel | Fruité, cristallisé |
| Miel de forêt | Miel | Permanent, selon stock | Pot de 500 g, grille du miel | miella, liquide |
| Confitures | Confitures | Permanent, selon stock | À définir | Parfums à lister |
| Bougies à la cire d'abeille | Bougies | Sur demande (proposé) | Sur demande | Infos données par message |

Grille du miel, variétés mélangeables : 1 pot 9 €, 2 pots 17 €, 3 pots 25 €, 6 pots 50 € et le 7e offert.

## Structure de la page et parcours mobile

Tout tient sur une seule page, en une colonne : l'offre de saison passe devant, le catalogue permanent suit, et le contact reste à portée de pouce.

> Schéma « structure de la page sur mobile · 7 zones » : voir le document source (non exportable en Markdown).

Le visiteur ouvre le lien depuis Slack et voit d'abord ce qui est limité dans le temps. Il parcourt ensuite les catégories, ouvre une fiche s'il veut le détail, puis appelle ou envoie un SMS. Sur ordinateur, l'ordre des sections reste le même.

## Fiches produit

Chaque produit est une carte compacte qui s'ouvre sur place pour montrer le détail, sans changer de page.

**Carte fermée**, à lire en survolant la page :

- photo ;
- nom ;
- badge de statut ;
- prix de départ, par exemple « dès 13,50 € » ;
- une ligne d'accroche, par exemple « Doux, liquide ».

**Carte ouverte**, ajoute :

- goût, texture et usages ;
- origine et producteur, par exemple « rucher permanent », le lieu, qui le fait ;
- tous les formats, avec poids, prix et prix au kilo ;
- un rappel du contact (appel, SMS).

**Comportement**

- Chaque fiche est un `<details>` natif : elle s'ouvre et se ferme sans JavaScript, au clavier comme au doigt.
- L'identifiant du produit sert d'ancre, par exemple `#miel-acacia`. Un lien avec ancre ouvre la fiche et y fait défiler la page.
- Ouvrir une fiche met à jour l'URL, pour qu'on puisse copier un lien direct vers ce produit (proposé).

La composition et les allergènes n'ont pas de champ dédié. La description reste libre et peut les mentionner, par exemple « cerises à la liqueur ».

## Stock et statuts

Le stock s'affiche en statuts, jamais en quantités : pas besoin de mettre le site à jour après chaque pot vendu.

| Statut affiché | Valeur dans le JSON | Affichage | Quand l'utiliser |
| --- | --- | --- | --- |
| Dispo | `dispo` | Badge vert | Stock normal |
| Bientôt épuisé | `bientot-epuise` | Badge orange | Les derniers pots ou ballotins |
| Épuisé | `epuise` | Badge gris, carte grisée, placée en fin de catégorie (proposé) | Plus rien en stock |
| Sur demande (proposé) | `sur-demande` | Badge neutre, pas de prix | Produits sans prix fixe, comme les bougies |

Un produit épuisé reste visible : les visiteurs savent qu'il existe et peuvent demander quand il revient. Le badge porte toujours un mot en plus de sa couleur, pour rester lisible par tous.

## Offres saisonnières

Une catégorie saisonnière s'affiche en tête de page jusqu'à sa date de fin, puis disparaît seule, sans redéploiement. Les chocolats de Noël sont le premier cas, avec une fin au 11 décembre.

- Une catégorie devient saisonnière dès qu'elle a un bloc `seasonal`, avec `until` (date au format `AAAA-MM-JJ`, incluse) et `label` (« Commandes jusqu'au 11 décembre »).
- Au chargement, le script compare la date du jour, en heure de Paris, à `until`. Si elle est dépassée, la catégorie n'est pas affichée.
- Pour obtenir la date de Paris quel que soit le fuseau du visiteur : `new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })`, qui renvoie `AAAA-MM-JJ` et se compare directement à `until`.
- La section a un traitement visuel à part (couleur d'accent, titre de type « Édition Noël ») et affiche son `label` en évidence.
- Un champ `from` optionnel permet de préparer une offre à l'avance, par exemple Pâques (proposé).
- Plusieurs offres en même temps s'affichent dans l'ordre du JSON (proposé).

Une fois la saison finie, on retire la catégorie du JSON ou on change ses dates pour l'année suivante.

## Tarification

On ne saisit dans le JSON que le poids et le prix de chaque format. Le prix au kilo est calculé par le site, et la grille du miel est définie une seule fois pour toute la catégorie.

**Prix au kilo.** Prix au kilo = prix ÷ poids en kilos, arrondi au centime. On évite ainsi les erreurs de calcul à la main. Il peut y avoir un petit écart avec l'arrondi du flyer : le ballotin de guinettes de 285 g donne 57,89 €/kg, là où le flyer indique 58 €/kg.

**Grille dégressive.** Elle est portée par la catégorie, s'affiche une seule fois sous son titre et s'applique à toutes les variétés, qu'on peut mélanger. Pour le miel :

| Quantité | Prix | Prix par pot |
| --- | --- | --- |
| 1 pot | 9 € | 9,00 € |
| 2 pots | 17 € | 8,50 € |
| 3 pots | 25 € | 8,33 € |
| 6 pots + le 7e offert | 50 € | 7,14 € (sur 7 pots) |

La colonne « Prix par pot » est calculée et son affichage est proposé.

**Affichage.**

- Les montants sont formatés à la française avec `Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })`, ce qui donne « 16,50 € ».
- La carte fermée affiche le prix du plus petit format (« dès 13,50 € »). Pour une catégorie avec grille, c'est le prix d'un pot.
- Un produit sans prix affiche « Prix sur demande ».

## Modèle de données

Tout le contenu variable tient dans un seul fichier, `products.json` : des catégories qui contiennent des produits, chaque produit ayant un ou plusieurs formats.

```json
{
  "$schema": "./products.schema.json",
  "contact": { "phone": "+33XXXXXXXXX", "display": "06 XX XX XX XX" },
  "categories": [
    {
      "id": "chocolats-noel",
      "name": "Chocolats artisanaux",
      "seasonal": { "until": "2026-12-11", "label": "Commandes jusqu'au 11 décembre" },
      "products": [
        {
          "id": "ballotin-guinettes",
          "name": "Ballotin de guinettes",
          "status": "dispo",
          "tagline": "Cerises à la liqueur enrobées de chocolat",
          "formats": [
            { "weightG": 285, "price": 16.5, "label": "12-14 guinettes" },
            { "weightG": 431, "price": 25, "label": "20-22 guinettes" }
          ],
          "photos": ["img/ballotin-guinettes.webp"]
        }
      ]
    },
    {
      "id": "miel",
      "name": "Miel",
      "priceTiers": [
        { "qty": 1, "price": 9 },
        { "qty": 2, "price": 17 },
        { "qty": 3, "price": 25 },
        { "qty": 6, "price": 50, "note": "+ le 7e offert" }
      ],
      "products": [
        {
          "id": "miel-acacia",
          "name": "Acacia",
          "status": "dispo",
          "tagline": "Doux, liquide",
          "description": "Goût, texture, usages…",
          "origin": "Rucher permanent, lieu, producteur…",
          "formats": [{ "weightG": 500 }],
          "photos": ["img/miel-acacia.webp"]
        }
      ]
    }
  ]
}
```

| Champ | Niveau | Obligatoire | Rôle |
| --- | --- | --- | --- |
| `contact.phone` | Racine | Oui | Numéro au format international, pour les liens `tel:` et `sms:` |
| `contact.display` | Racine | Oui | Numéro tel qu'il s'affiche |
| `id` | Catégorie | Oui | Identifiant unique, ancre de la section |
| `name` | Catégorie | Oui | Titre de la section |
| `intro` | Catégorie | Non | Une phrase sous le titre (proposé) |
| `seasonal.until`, `seasonal.label`, `seasonal.from` | Catégorie | Non | Rend la catégorie saisonnière ; `from` est optionnel |
| `priceTiers[]` : `qty`, `price`, `note` | Catégorie | Non | Grille dégressive commune à la catégorie |
| `id` | Produit | Oui | Identifiant unique, ancre de la fiche (`#miel-acacia`) |
| `name` | Produit | Oui | Nom affiché |
| `status` | Produit | Oui | `dispo`, `bientot-epuise`, `epuise` ou `sur-demande` |
| `tagline` | Produit | Non | Ligne courte de la carte fermée |
| `description` | Produit | Non | Goût, texture, usages |
| `origin` | Produit | Non | Origine et producteur |
| `formats[]` : `weightG`, `price`, `label` | Produit | Oui, sauf `sur-demande` | Poids en grammes, prix en euros, précision libre |
| `photos[]` | Produit | Non | Chemins dans `img/` ; la première sert de vignette |

**Règles**

- Dans une catégorie avec `priceTiers`, le `price` des formats peut être omis : le prix d'une unité vient de la grille.
- Les `id` sont en minuscules, sans accents ni espaces, et uniques sur tout le fichier.
- Le fichier `products.schema.json` (JSON Schema) décrit ces règles. Grâce à `$schema`, VS Code et Cursor donnent l'autocomplétion et signalent les erreurs à l'édition.
- L'éditeur web de GitHub ne vérifie pas le schéma, donc la page doit tolérer les erreurs. Un produit invalide est ignoré, avec un avertissement dans la console. Un JSON illisible affiche « Catalogue momentanément indisponible », et le contact reste visible.

## Architecture technique

Trois fichiers statiques et un JSON, sans framework, sans dépendance et sans étape de build. Le navigateur lit le catalogue au chargement et construit la page.

```
buy-me-plane/
├── index.html            structure fixe, balises Open Graph, noindex
├── styles.css            tokens CSS (couleurs, typo, espacements) puis composants
├── app.js                lecture du JSON, rendu, ancres, dates de saison
├── products.json         tout le contenu variable
├── products.schema.json  schéma de validation pour l'éditeur
├── img/                  photos WebP + image d'aperçu og-cover.jpg
└── README.md             comment mettre à jour le catalogue
```

**Chargement de la page**

1. `index.html` affiche tout de suite l'en-tête, le pied de page et la barre de contact.
2. `app.js` charge `products.json` avec `fetch('products.json', { cache: 'no-cache' })`. GitHub Pages met les fichiers en cache environ 10 minutes, et cette option force le navigateur à vérifier s'il existe une version plus récente.
3. Le script filtre les catégories saisonnières expirées, trie les produits épuisés en fin de catégorie et génère le HTML à partir d'éléments `<template>`.
4. Si l'URL contient une ancre, la fiche correspondante est ouverte et la page défile jusqu'à elle.

**À savoir**

- En local, `fetch` ne marche pas en ouvrant le fichier directement : il faut un petit serveur, par exemple `python3 -m http.server`.
- Sans JavaScript, seuls l'en-tête et le contact s'affichent, avec un message `<noscript>`. C'est acceptable pour ce public.
- Les variables CSS centralisent les choix visuels. Appliquer les maquettes revient surtout à modifier ces tokens et quelques composants.

## Hébergement et mise à jour

Le site est publié par GitHub Pages depuis la branche `main` du repo `POWLAIR/buy-me-plane`, à l'adresse `powlair.github.io/buy-me-plane`. Chaque commit sur `main` remet le site en ligne, en général en une à deux minutes.

**Mise en place**

- Repo public : avec un compte GitHub gratuit, Pages ne publie que des repos publics (voir Partage, référencement et confidentialité).
- Réglages → Pages → « Deploy from a branch », branche `main`, dossier racine. Aucune GitHub Action n'est nécessaire.

**Changer un statut ou un prix depuis le téléphone**

1. Ouvrir `products.json` sur github.com, dans le navigateur du téléphone.
2. Toucher l'icône crayon pour éditer le fichier.
3. Modifier la valeur, par exemple `"status": "epuise"`.
4. Valider avec « Commit changes », directement sur `main`.
5. Recharger le site une à deux minutes plus tard pour vérifier.

**Ajouter un produit ou une photo.** Plus confortable depuis l'ordinateur : copier un produit existant dans le JSON, l'adapter, déposer la photo dans `img/`, puis commit et push. L'autocomplétion du schéma évite les fautes de frappe.

Le `README.md` du repo reprend ces étapes, pour s'y retrouver dans six mois.

## Design et mobile first

L'identité visuelle sera fixée par des maquettes faites à part, avec des skills de design. Cette section liste les contraintes que ces maquettes doivent respecter.

**Contraintes mobile first**

- Concevoir d'abord pour un écran de 360 px de large, puis élargir.
- Une seule colonne de cartes sur mobile. Deux colonnes à partir de 768 px (proposé), sans changer l'ordre des sections.
- Zones tactiles d'au moins 44 × 44 px : cartes, boutons, liens.
- Texte courant en 16 px minimum.
- Barre de contact fixée en bas de l'écran, avec « Appeler » et « SMS » (proposé).
- Toutes les photos au même format, pour une grille régulière.
- Section saisonnière clairement distincte du catalogue permanent.

**Pistes à explorer dans les maquettes** (aucune n'est tranchée)

- Artisanal chaleureux : crème, ambre, brun chocolat, titres en serif douce.
- Épicerie fine épurée : beaucoup de blanc, un seul accent doré, tout repose sur les photos.
- Étiquette de marché : kraft, typo type tampon, prix façon ardoise.
- Moderne et coloré : une couleur par catégorie, typo sans-serif ronde.

**Maquettes attendues**

- Mobile : page complète, fiche ouverte, section de saison, produit épuisé, produit sur demande.
- Desktop : page complète.
- Image d'aperçu Slack (1200 × 630 px).

Une fois les maquettes validées, leurs couleurs, typos et espacements deviennent les variables CSS de `styles.css`.

## Photos et médias

On part des photos actuelles, recadrées toutes au même format et allégées pour le mobile. Le post Slack ne contient que des chocolats et le flyer : il manque des photos de miel et de confitures.

| Élément | Règle |
| --- | --- |
| Format | Carré 1:1, recadré sur le produit (proposé) |
| Fichier | WebP, deux tailles : 600 px et 1200 px de côté, servies avec `srcset` |
| Poids | Moins de 150 Ko par image en 1200 px (proposé) |
| Chargement | `loading="lazy"` sauf pour les premières images ; `width` et `height` renseignés pour éviter que la page saute |
| Texte alternatif | Nom du produit et sa ligne d'accroche |
| Produit sans photo | Visuel de remplacement par catégorie |
| Image d'aperçu Slack | `img/og-cover.jpg`, 1200 × 630 px, en JPEG pour une compatibilité maximale |
| Nommage | Identifiant du produit, par exemple `miel-acacia.webp` |

La photo du flyer « Nos Chocolats » n'est pas une photo de produit. Elle peut servir de source pour vérifier les prix, pas de vignette.

## Partage, référencement et confidentialité

Le lien est fait pour être collé dans Slack, pas pour être trouvé sur Google. L'aperçu Slack est donc la vraie vitrine, et le site demande aux moteurs de recherche de ne pas l'indexer.

**Aperçu dans Slack**

- Balises dans `index.html` : `og:title`, `og:description`, `og:image` (URL absolue de `og-cover.jpg`), `og:url`, plus `twitter:card` en `summary_large_image`.
- Slack lit le HTML sans exécuter le JavaScript. L'aperçu ne peut donc pas venir du JSON : pour annoncer une saison dans l'aperçu, il faut modifier `index.html` à la main.
- Un lien vers une fiche (`#miel-acacia`) affiche le même aperçu que la page d'accueil.
- Slack garde un aperçu en cache pendant un moment. Une nouvelle image peut mettre du temps à apparaître sur un lien déjà partagé.

**Pas de référencement**

- `<meta name="robots" content="noindex">` dans `index.html`.
- Pas de `robots.txt` : sur une adresse `powlair.github.io/buy-me-plane`, il ne serait pas lu, car seul celui à la racine du domaine compte. Et s'il bloquait l'exploration, les robots ne verraient même plus la balise `noindex`.

**Confidentialité**

- Le numéro de téléphone est visible par toute personne qui a le lien. Un lien Slack peut circuler au-delà du public prévu, et `noindex` n'y change rien.
- Le repo doit être public pour GitHub Pages gratuit. Le numéro sera donc aussi lisible dans `products.json` sur GitHub, y compris par la recherche de code.
- Si c'est gênant, Netlify et Vercel publient gratuitement depuis un repo privé. C'est un point ouvert, à trancher avant la mise en ligne.

## Accessibilité et performance

Objectif : un score Lighthouse mobile d'au moins 90 en performance et en accessibilité (proposé). C'est atteignable sans effort particulier avec un site sans dépendance.

**Accessibilité**

- [ ] HTML sémantique : `header`, `main`, une `section` par catégorie avec son `h2`, `footer`
- [ ] Fiches en `<details>` / `<summary>`, utilisables au clavier
- [ ] Contraste du texte d'au moins 4,5:1 (niveau WCAG AA)
- [ ] Badges de statut avec un mot, pas seulement une couleur
- [ ] Focus visible sur tous les éléments interactifs
- [ ] Texte alternatif sur chaque photo
- [ ] Liens `tel:` et `sms:` au format international, numéro affiché lisiblement
- [ ] Animations désactivées si `prefers-reduced-motion` est activé
- [ ] `lang="fr"` sur la balise `html`

**Performance**

- [ ] Aucune bibliothèque externe
- [ ] Une ou deux polices web au plus, en `woff2`, avec `font-display: swap`
- [ ] Images WebP, responsive et chargées à la demande (voir Photos et médias)
- [ ] Moins de 500 Ko au premier affichage, images comprises (proposé)
- [ ] Test sur un vrai téléphone Android, en 4G

## Points ouverts

Ces points bloquent le contenu ou la mise en ligne. Les deux premiers sont à régler en priorité pour que la page soit complète.

- [ ] Liste des confitures : parfums, poids, prix
- [ ] Photos du miel et des confitures
- [ ] Origine et producteur de chaque produit (lieu du rucher, chocolatier), et leur accord pour être cités
- [ ] Numéro de contact à afficher. Le XX XX XX XX XX du flyer n'est pas forcément celui à mettre sur le site.
- [ ] Repo public sur GitHub avec le numéro visible : accepter, ou publier depuis un repo privé sur Netlify ou Vercel
- [ ] Statut « Sur demande » pour les bougies : à valider
- [ ] Prix au kilo arrondi au centime, quitte à légèrement différer du flyer : à valider
- [ ] Direction visuelle, à fixer avec les maquettes
- [ ] Phrase d'accroche du site et texte de l'aperçu Slack
- [ ] Choix marqués « proposé » dans ce document : à valider ou à modifier

## Plan de réalisation

L'ordre permet d'avoir une première version en ligne avant les maquettes, puis de l'habiller. Pour servir les commandes de Noël, le site doit être en ligne bien avant le 11 décembre.

1. Créer le repo `buy-me-plane` et activer GitHub Pages, avec une page vide en ligne.
2. Écrire `products.json` et `products.schema.json` avec le catalogue actuel.
3. Coder le rendu dans `app.js` : catégories, cartes, fiches dépliables, statuts, grille de prix, section de saison, ancres.
4. Poser des styles de base mobile first, avec les tokens CSS.
5. Ajouter les balises Open Graph et `noindex`, puis tester l'aperçu dans Slack.
6. Préparer les photos : recadrage, WebP, image d'aperçu.
7. Mettre en ligne cette première version et partager le lien.
8. Faire les maquettes avec les skills de design.
9. Appliquer les maquettes : tokens, composants, ajustements desktop.
10. Faire les vérifications : Lighthouse mobile, contrastes, test sur Android, une mise à jour du JSON depuis le téléphone.
11. Écrire le `README.md` de mise à jour.
