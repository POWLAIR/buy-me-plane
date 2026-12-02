---
name: buy-me-plane
description: Une boutique sobre — fond blanc, une encre presque noire, une seule police, des filets fins ; la photo, le prix et le statut d'abord.
colors:
  bg: "#ffffff"
  ink: "#1a1a18"
  ink-2: "#3d3c39"
  muted: "#5f5e5a"
  line: "#e7e5e0"
  line-strong: "#cfccc5"
  surface: "#f5f4f0"
  accent: "#a01c1c"
  accent-pale: "#fbeeee"
  best: "#fdf6e6"
  tag-bg: "#f2dfae"
  tag-ink: "#6b4300"
  ok: "#1f7a45"
  soon: "#c2410c"
  out: "#8a8780"
typography:
  font:
    fontFamily: "'Inter', system-ui, sans-serif"
    file: "fonts/inter-variable.woff2 (variable 100–900, licence OFL : fonts/inter-OFL.txt)"
  scale:
    h1: "26px mobile, 34px tablette · 600 · -0.025em"
    h2: "24px mobile, 28px tablette · 600 · -0.02em"
    body: "16px · 400 · 1.5"
    name-price: "16px · 500 (nom), 600 (prix)"
    secondary: "14px (statut, accroche en liste, prix au kilo)"
    label: "12–13px capitales espacées (sous-section, « Formats », étiquettes)"
spacing:
  gutter: "16px mobile, 32px tablette"
  grid-gap: "12 × 28px mobile, 16 × 32px tablette"
  section: "40px haut, 48px bas ; séparateur de 8px surface entre rayons"
radius:
  card: "6px"
  panel: "8px"
breakpoints:
  tablet: "768px"
  desktop: "1100px"
---

# Design System: buy-me-plane

## Overview

Une boutique en ligne classique et sérieuse, dans l'esprit des thèmes Shopify sobres : fond blanc, une seule encre presque noire, une seule police, des filets fins. Rien ne décore : les photos, les prix et les statuts portent la page. Maquette de référence : https://claude.ai/artifact/2fsdCr2FH1N1FZKZ5TCZKP (mobile 360 px et tablette 768 px).

## Colors

- **Encre** (`ink`) : textes, boutons à contour, pastille du rayon en cours, numéros des marchés.
- **Gris** (`muted`) : textes secondaires (6,4:1 sur blanc). `ink-2` pour les textes longs des fiches.
- **Surface** (`surface`) : fond des photos et des vignettes, séparateur de 8 px entre rayons, en-tête de la grille de prix, pied de page.
- **Filets** (`line`) : 1 px, entre les lignes de liste, autour des fiches ouvertes et des formats.
- **Saison** (`accent`, `accent-pale`) : uniquement le titre de l'offre (« Édition Noël ») et la date limite.
- **Meilleur prix** (`best`, `tag-bg`, `tag-ink`) : la ligne la moins chère au pot de la grille.
- **Statuts** : un point coloré devant le mot (`ok`, `soon`, `out`, contour pour « Sur demande »), jamais la couleur seule.

### Named Rules

**Le rouge, c'est la saison.** Rien d'autre n'est rouge.

**Pas de fond de couleur par rayon.** Tous les rayons sont sur blanc, séparés par une bande `surface`.

## Typography

Une seule police auto-hébergée, Inter, en variable. Hiérarchie par la taille et la graisse, jamais par une deuxième famille. Les prix en chiffres tabulaires.

Les libellés secondaires (statut, prix au kilo, accroche dans une liste) sont en 14 px ; le texte courant reste en 16 px.

## Layout

Mobile d'abord, marge de 16 px.

- **Bandeau d'annonce** (noir, 40 px) : la première offre de saison et sa date, lien vers le rayon.
- **En-tête** : le nom du site, puis la barre des rayons en pastilles qui défilent. Sur mobile, la ligne du nom remonte et seule la barre reste collée en haut.
- **Mobile** : cartes en deux colonnes ; listes en une colonne.
- **Dès 768 px** : le nom et les rayons sur une seule ligne collée ; cartes en trois colonnes ; rayon saisonnier avec la photo bandeau à gauche du titre ; rayons en liste avec titre et grille de prix à gauche (17 rem), produits à droite ; marchés en deux colonnes (liste, carte).
- **Dès 1100 px** : cartes en quatre colonnes, listes en deux colonnes. Contenu limité à 70 rem.

## Components

### Carte produit

Photo carrée sur fond `surface` (rayon 6 px), puis le nom de la sous-section en petites capitales s'il y en a une, le nom, le prix (« dès » quand les formats n'ont pas le même prix), le statut. L'accroche n'est pas sur la carte fermée : elle ouvre la fiche. « Bientôt épuisé » et « Épuisé » se répètent en étiquette sur la photo ; une carte épuisée a sa photo grisée et passe en fin de rayon.

### Fiche ouverte

Toute la carte est un bouton qui ouvre un volet (`<dialog>` modal) : sur mobile, un bottom sheet qui monte du bas (90 % de la hauteur au plus, coins arrondis, poignée ; on le tire vers le bas pour le fermer) ; dès 768 px, un volet de 28 rem collé à droite. Les deux se referment en glissant : photo ou pot dessiné, nom, prix et statut, accroche, description, origine, grille de prix du rayon, formats à choisir (poids, précision, prix, prix au kilo), date de la saison. En pied de volet, la quantité et « Ajouter au panier ». Le panier s'ouvre dans le même volet depuis un bouton flottant noir, et compose le message à copier.

### Ligne de liste

Pour les rayons `layout: "list"` : pastille de couleur (44 px) ou vignette, nom et accroche, prix et statut à droite, chevron. « Sur demande » devient une pastille à contour, sans prix en double.

### Grille de prix

Un tableau encadré : en-tête « Prix au pot de 500 g » sur `surface`, une ligne par quantité avec le total à droite et « soit 8,50 € le pot » dessous ; la meilleure ligne sur fond `best` avec l'étiquette « Meilleur prix ».

### Voir les N autres

Au-delà de 10 cartes, les 8 premières s'affichent, puis un bouton à contour (pleine largeur sur mobile, centré sur tablette) qui déplie les autres. Un lien direct vers une carte cachée déplie la liste.

### Marchés

Liste numérotée (pastille noire, ville, jour, lien « Carte ») et carte OpenStreetMap cadrée d'un filet, avec les repères numérotés et les étiquettes blanches.

## Do's and Don'ts

### Do:

- Garder un mot sur chaque statut.
- Passer en liste un rayon sans photos.
- Garder toutes les photos carrées, sur fond `surface`.

### Don't:

- Pas de deuxième police, pas de capitales géantes, pas de cadre épais.
- Pas d'ombre portée, sauf sous les boutons et étiquettes posés sur une photo ou une carte.
- Pas de rouge ailleurs que sur la saison.
- Pas de photo détourée ni générée : les vraies photos, cadrées en carré.
