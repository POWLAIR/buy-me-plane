---
name: buy-me-plane
description: L'épicerie de quartier — une enseigne, une seule encre, et chaque prix affiché comme une étiquette de rayon.
colors:
  paper: "#fbfaf6"
  white: "#ffffff"
  ink: "#1e3b2c"
  ink-soft: "#536559"
  line: "#d3d8cd"
  honey: "#eeb135"
  honey-pale: "#fbf0d2"
  plum-pale: "#f6e5ea"
  berry: "#b4231f"
  ok: "#2f8a4e"
  soon: "#d9822b"
  out: "#9a948a"
typography:
  sign:
    fontFamily: "'Big Shoulders Display', 'Arial Narrow', sans-serif"
    fontWeight: 900
    textTransform: uppercase
    lineHeight: 0.9
    use: "enseigne, titres de rayon, prix, navigation"
  serif:
    fontFamily: "'Instrument Serif', Georgia, serif"
    fontStyle: italic
    fontWeight: 400
    use: "noms des produits, accroches de rayon, origine"
  text:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.45
    use: "accroches, descriptions, statuts"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  5: "24px"
  6: "40px"
  7: "64px"
components:
  shelf-label:
    backgroundColor: "{colors.white}"
    border: "2px solid {colors.ink}"
  date:
    backgroundColor: "{colors.berry}"
    textColor: "{colors.white}"
    rounded: "999px"
  price-board:
    backgroundColor: "{colors.paper}"
    border: "2px solid {colors.ink}"
    best: "{colors.honey}"
---

# Design System: buy-me-plane

## Overview

Une épicerie de quartier française : une enseigne en capitales condensées entre deux doubles filets, des rayons signalés par de petits pictogrammes, et chaque prix posé sur une étiquette de rayon, comme en magasin. Le décor reste sobre (fond clair, une encre, ni texture ni rotation) pour que la disponibilité et le prix se lisent tout de suite. Inspirations : l'enseigne de Causses, la retenue des confituriers (La Chambre aux Confitures, Bonne Maman), l'étiquette du Rucher de Rimons.

## Colors

- **Encre** (`ink`) : la seule couleur de dessin. Textes, filets, cadres des photos et des étiquettes, pictogrammes.
- **Papier** (`paper`) : le fond. **Blanc** (`white`) : les étiquettes de rayon.
- **Miel** (`honey`) : la meilleure offre de la grille. **Miel pâle** (`honey-pale`) : le fond du rayon miel, de l'affichette de saison et des vignettes.
- **Prune pâle** (`plum-pale`) : le fond du rayon confitures.
- **Groseille** (`berry`) : uniquement la date limite de la saison.
- Statuts : `ok`, `soon`, `out` colorent une petite pastille devant le mot, jamais le mot seul.

### Named Rules

**Une seule encre.** Tout ce qui est dessiné l'est en vert épicerie. Une nouvelle couleur ne sert que de fond de rayon, en très pâle.

**Le rouge, c'est la date.**

## Typography

Deux polices auto-hébergées, plus la police du système pour le texte courant.

- **Enseigne** (`fonts/big-shoulders-display.woff2`, 700–900, capitales) : le nom du site, les titres de rayon et de sous-section, la navigation, les prix.
- **Serif italique** (`fonts/instrument-serif-italic.woff2`) : les noms des produits, les phrases d'accroche, l'origine.
- **Texte** (police système, 16 px) : accroches, descriptions, statuts.

### Named Rules

**Les centimes en petit.** Un prix s'écrit comme sur une étiquette : les euros en gros, « ,50 € » à 55 %. Le lecteur d'écran lit le montant entier.

## Layout

Mobile d'abord, marge de 16 px. Les rayons se suivent en pleine largeur, séparés par un filet de 2 px ; la barre des rayons reste collée en haut.

- **Mobile** : cartes en deux colonnes, listes en une colonne.
- **Dès 600 px** : cartes en trois colonnes, listes en deux ; le produit vedette de la saison prend 2 × 2 cases.
- **Dès 900 px** : chaque rayon a sa colonne d'étiquette à gauche (17 rem : titre, accroche, grille de prix collante) et ses produits à droite ; les sous-sections de la saison suivent le même principe. Contenu limité à 72 rem.
- **Dès 1200 px** : cartes en quatre colonnes.

## Components

### Étiquette de rayon (signature)

Sous la photo de chaque carte : le nom en serif italique sur toute la largeur, puis le format à gauche et le prix en gros à droite (« dès » au-dessus s'il y a plusieurs formats ou une grille), puis « soit 57,89 € le kg » sous un filet fin quand le poids est connu. Cadre encre de 2 px, fond blanc.

### Carte

Photo carrée cadrée d'encre, étiquette de rayon, accroche, statut, « + Détails » si la fiche a plus à montrer. Ouverte, la carte prend toute la largeur de la grille.

### Ligne de liste

Pour les rayons `layout: "list"` : vignette de 72 px, nom, accroche, statut à gauche ; prix, prix au kilo et « + Détails » à droite ; filet pointillé entre les lignes.

### Vignette sans photo

L'alvéole (hexagone) de la couleur du produit (`color`) sur fond d'alvéoles ; à défaut, le nom du produit en grand, en serif italique.

### Affichette de saison

Cadre double (2 px plein, puis 1 px à 4 px d'écart) sur fond d'alvéoles miel pâle : le titre en capitales géantes, le nom de la catégorie en serif, la date en pilule groseille.

### Ardoise de prix

La grille dégressive : quantité en serif, prix par pot dessous, pointillés, total en gros ; la meilleure offre sur fond miel.

### Marchés

Dernier rayon de la page, avec son pictogramme d'étal dans la barre. Chaque marché est une étiquette blanche cadrée d'encre : numéro dans une alvéole d'encre, jour en serif italique, ville en capitales, lien « Ouvrir la carte ». La carte OpenStreetMap est cadrée comme une photo ; les repères reprennent l'alvéole numérotée et une étiquette cadrée, les villes repères (Bordeaux) un simple point. Dès 900 px, l'intro passe dans la colonne d'étiquette et la liste se place à gauche de la carte.

## Do's and Don'ts

### Do:

- Afficher chaque prix comme une étiquette de rayon, avec le prix au kilo quand il est connu.
- Garder un mot sur chaque statut.
- Passer en liste un rayon long ou sans photos.

### Don't:

- Pas de texture, de rotation ni d'ombre portée.
- Pas de rouge ailleurs que sur la date.
- Pas de troisième police.
- Pas de photo détourée ni générée : les vraies photos, cadrées en carré.
