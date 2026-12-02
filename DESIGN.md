---
name: buy-me-plane
description: L'étal du producteur — photos en grand, prix collés en pastilles, une couleur franche par catégorie.
colors:
  honey: "#f4a100"
  honey-deep: "#d98a00"
  chocolate: "#3b1f14"
  chocolate-soft: "#5c3a2c"
  fir: "#1e5b3a"
  fir-deep: "#164a2e"
  plum: "#6e1f3f"
  berry: "#c4161c"
  white: "#ffffff"
  snow: "#fbf8f3"
  dispo-bg: "#e3f1e8"
  epuise-bg: "#ece6e2"
typography:
  display:
    fontFamily: "'Bricolage Grotesque', ui-rounded, system-ui, sans-serif"
    fontSize: "clamp(4.25rem, 19vw, 9.5rem)"
    fontWeight: 800
    lineHeight: 0.88
    letterSpacing: "-0.045em"
  heading:
    fontFamily: "'Bricolage Grotesque', ui-rounded, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 12vw, 6rem)"
    fontWeight: 800
    lineHeight: 0.88
    letterSpacing: "-0.045em"
  title:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
rounded:
  s: "12px"
  m: "20px"
  l: "28px"
  pill: "999px"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  5: "24px"
  6: "40px"
  7: "64px"
components:
  product-card:
    backgroundColor: "{colors.white}"
    textColor: "{colors.chocolate}"
    rounded: "{rounded.m}"
  price-sticker:
    backgroundColor: "{colors.white}"
    textColor: "{colors.chocolate}"
    size: "68px"
  date-sticker:
    backgroundColor: "{colors.berry}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  button-primary:
    backgroundColor: "{colors.chocolate}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    height: "52px"
    padding: "0 24px"
  price-tier:
    backgroundColor: "{colors.honey}"
    textColor: "{colors.chocolate}"
    rounded: "{rounded.m}"
    padding: "16px"
---

# Design System: buy-me-plane

## Overview

L'étal d'un producteur au marché : les produits en grand, leur prix collé dessus en pastille ronde, une couleur franche qui remplit tout l'écran pour chaque rayon. On a envie avant d'avoir lu. Chaque catégorie est un aplat pleine largeur ; la saison ouvre la page avec son produit vedette, son prix et sa date.

## Colors

### Primary

- **Miel** (`honey`) : la barre du haut, l'aplat de la saison, les tuiles de la grille de prix et les vignettes sans photo.
- **Chocolat** (`chocolate`) : l'encre de toute la page, le bouton principal, le pied de page.

### Secondary

- **Sapin** (`fir`) : l'aplat des bougies, texte blanc.
- **Prune** (`plum`) : l'aplat des confitures, texte blanc.

### Tertiary

- **Groseille** (`berry`) : uniquement la pastille de date de la saison.

### Neutral

- **Blanc** (`white`) : pastilles de prix, cartes, aplat du miel. **Neige** (`snow`) : les cartes posées sur blanc.

### Named Rules

**Une couleur par rayon.** Saison sur miel, miel sur blanc, confitures sur prune, bougies sur sapin. Un nouveau rayon prend une nouvelle couleur franche, jamais un gris.

**Le rouge, c'est la date.** La groseille ne sert qu'à dire jusqu'à quand.

## Typography

Une seule famille, Bricolage Grotesque, auto-hébergée (`fonts/bricolage-grotesque.woff2`, variable 200–800, largeur 75–100 %).

### Hierarchy

- **Display** (800, jusqu'à 9,5 rem, interlettrage −0,045 em, largeur 85 %) : le titre de la saison.
- **Heading** (800, jusqu'à 6 rem) : les titres de rayon.
- **Title** (800, 1,125 rem) : nom des produits.
- **Body** (400, 1 rem / 1,45) : accroches et descriptions.
- **Label** (700, 0,875 rem) : statuts, petites mentions.

### Named Rules

**Énorme ou normal, rien entre les deux.** Les titres sont très grands et très serrés ; tout le reste est à taille de lecture.

## Layout

Mobile d'abord : marge de 16 px, cartes en deux colonnes. Dès 768 px : marge de 40 px, saison en deux colonnes (titre géant à gauche, produit vedette à droite), cartes en trois colonnes, quatre dès 1100 px. Les aplats vont d'un bord à l'autre ; le contenu tient dans 72 rem. Barre du haut collante avec les liens vers chaque rayon.

## Elevation & Depth

Deux ombres seulement : la carte posée (douce, longue) et la pastille collée (plus marquée, pour qu'elle se détache de la photo).

## Shapes

Grands arrondis : 20 px pour les cartes, 28 px pour la photo vedette, pilule pour les boutons, statuts et la date ; cercle parfait pour les prix.

## Components

### Pastille de prix (signature)

Cercle blanc incliné de 8°, en haut à droite de la photo : « dès » en petit, le prix en gras. 68 px sur les cartes, 108 à 128 px sur le produit vedette. Variantes en pilule : « Épuisé » (chocolat) et « Prix sur demande » (blanc). Les pastilles du haut de page se collent à l'arrivée, une fois.

### Carte produit

Photo carrée en haut, nom, accroche, statut. Les cartes qui ont des détails (composition, formats, prix au kilo, origine) s'ouvrent avec « + Détails » et prennent alors toute la largeur de la grille ; les autres sont fixes. Sans photo, le nom s'écrit en grand en bas à gauche de la tuile (miel sur blanc ou sapin, chocolat sur l'aplat miel de la saison), pour laisser le coin à la pastille.

### Sous-sections

Dans un rayon chargé (la saison), des sous-titres découpent l'offre : titre gras de 1,75 à 2,75 rem, une phrase facultative, une photo facultative (4:3, 36 rem de large au plus sur écran large), puis la grille de cartes.

### Marchés

Section blanche « Sur les marchés » : une tuile miel par marché (repère numéroté chocolat, jour, ville en très gras, lien « Ouvrir la carte » vers OpenStreetMap), et la carte OpenStreetMap teintée miel avec les mêmes repères numérotés, placés par le script. Le crédit « © contributeurs OpenStreetMap » reste sous la carte.

### Grille de prix

Tuiles couleur miel : quantité, prix total en très gros, prix par pot ; la meilleure offre en chocolat.

### Bouton principal

Pilule chocolat, texte blanc gras, flèche vers le bas : « Voir les chocolats ».

## Do's and Don'ts

### Do:

- Mettre la photo en grand et le prix dessus.
- Garder un mot sur chaque statut.
- Donner à chaque rayon son aplat de couleur.

### Don't:

- Plus de deux pastilles par photo.
- Pas de rouge ailleurs que sur la date.
- Pas de surtitre, pas de deuxième police, pas de fond beige.
