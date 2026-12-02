# buy-me-plane

Site vitrine statique qui présente le miel, les confitures et les offres de saison. Une seule page, sans framework ni étape de build : le navigateur lit `products.json` et construit le catalogue.

Conception complète : [docs/conception.md](docs/conception.md).

## Mettre à jour le catalogue

Tout le contenu variable est dans [`products.json`](products.json). Chaque commit sur `main` remet le site en ligne, en général en une à deux minutes.

### Changer un statut ou un prix depuis le téléphone

1. Ouvrir `products.json` sur github.com, dans le navigateur du téléphone.
2. Toucher l'icône crayon pour éditer le fichier.
3. Modifier la valeur, par exemple `"status": "epuise"`.
4. Valider avec « Commit changes », directement sur `main`.
5. Recharger le site une à deux minutes plus tard pour vérifier.

L'éditeur de GitHub ne vérifie pas le fichier. Si un produit est mal écrit, il disparaît du site (un avertissement s'affiche dans la console du navigateur) ; si tout le fichier est cassé, le site affiche « Catalogue momentanément indisponible ».

### Statuts

| Valeur | Affichage |
| --- | --- |
| `dispo` | Point vert « Dispo » |
| `bientot-epuise` | Point orange « Bientôt épuisé », rappelé sur la photo : les derniers pots ou ballotins |
| `epuise` | « Épuisé » sur la photo grisée, carte placée en fin de rayon |
| `sur-demande` | « Prix sur demande » sur une carte, pastille « Sur demande » dans une liste |

### Ajouter un produit

Plus confortable depuis l'ordinateur, avec VS Code ou Cursor : le schéma (`products.schema.json`) donne l'autocomplétion et signale les erreurs.

1. Copier un produit existant dans la bonne catégorie et l'adapter.
2. Donner un `id` unique, en minuscules, sans accents ni espaces (`miel-lavande`). Il sert de lien direct : `…/buy-me-plane/#miel-lavande`.
3. Saisir pour chaque format le prix en euros (`price`) et, si on le connaît, le poids en grammes (`weightG`) : le prix au kilo est alors calculé par le site. Sans poids (les bougies), la carte montre juste le prix. Dans une catégorie avec grille (le miel), le prix peut être omis.
4. Commit et push sur `main`.

### Sous-sections

Un rayon peut être découpé en sous-sections, comme l'offre de Noël (Coffrets cadeaux, Chocolats, Foie gras). On les déclare une fois dans la catégorie, puis chaque produit indique la sienne :

```json
"groups": [
  { "id": "coffrets", "name": "Coffrets cadeaux" },
  { "id": "chocolats", "name": "Chocolats" }
],
"products": [
  { "id": "grand-coffret", "group": "coffrets", "…": "…" }
]
```

Les produits restent dans une seule grille, rangés dans l'ordre des sous-sections, avec le nom de la sienne en petit au-dessus de leur nom. Un produit sans `group` (ou avec un `group` inconnu) vient à la fin du rayon, sans ce nom.

### Présentation d'un rayon

- `"photo": "img/ballotins-banniere.webp"` : une photo bandeau en tête du rayon, à côté du titre sur tablette (l'offre de Noël). Facultatif.
- `"layout": "list"` : le rayon s'affiche en liste compacte, pratique pour un rayon sans photos (miel, confitures) ; sur tablette, le titre et la grille de prix passent à gauche de la liste. Sans ce champ, il s'affiche en grille de cartes avec photo carrée ; au-delà de 10 produits, les 8 premiers s'affichent, puis un bouton « Voir les N autres ».
- `"color": "#e2a83a"` sur un produit sans photo : sa vignette devient une pastille de cette couleur, par exemple la teinte d'un miel ou d'une confiture.

### Offre de saison

Une catégorie avec un bloc `seasonal` s'affiche en tête de page jusqu'à `until` inclus (heure de Paris), puis disparaît seule :

```json
"seasonal": { "from": "2027-03-15", "until": "2027-04-02", "title": "Édition Pâques", "label": "Commandes jusqu'au 2 avril" }
```

`from` est optionnel et permet de préparer une offre à l'avance. Une fois la saison finie, retirer la catégorie ou changer ses dates pour l'année suivante.

L'aperçu Slack ne lit pas le JSON : pour annoncer une saison dans l'aperçu, modifier les balises `og:` de `index.html`.

### Marchés

La section « Sur les marchés » vient du bloc `markets` de `products.json` : pour chaque marché, la ville (`town`), le jour (`when`, ex. « Le samedi matin ») et ses coordonnées (`lat`, `lon`). Changer un jour ou un texte se fait directement dans le JSON.

La carte (`img/carte-marches.webp`) est une image fixe tirée d'OpenStreetMap, avec ses limites dans `markets.map.bounds` ; les repères sont placés par le site. Un marché hors de ces limites est signalé dans la console et n'a pas de repère : il faut alors refaire la carte.

### Photos

- Format carré, recadré sur le produit, en WebP.
- Deux fichiers par photo, nommés d'après l'`id` du produit : `img/miel-acacia.webp` (1200 px de côté, moins de 150 Ko) et `img/miel-acacia-600.webp` (600 px).
- Dans le JSON : `"photos": ["img/miel-acacia.webp"]`. Sans photo, la vignette montre la pastille de couleur du produit (`color`) ou, à défaut, « Photo à venir ».
- Image d'aperçu Slack : `img/og-cover.jpg`, 1200 × 630 px, en JPEG.

## Voir le site en local

`fetch` ne marche pas en ouvrant `index.html` directement : il faut un petit serveur.

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000.

Avant un commit, vérifier que le JSON est lisible :

```bash
python3 -m json.tool products.json >/dev/null && echo OK
```
