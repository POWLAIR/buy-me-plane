# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Collègues et proches de Paul. Ils ouvrent le lien depuis Slack ou un message, presque toujours sur leur téléphone, souvent entre deux choses. Leur question : qu'est-ce qui est disponible en ce moment, et à quel prix ?

## Product Purpose

Remplacer les longs messages Slack par un lien unique, toujours à jour, qui montre les produits que Paul fait circuler : miel toute l'année selon le stock, offres de saison (chocolats de Noël), bougies à la cire d'abeille. Le site informe seulement : il ne vend pas et ne dit pas comment commander. Réussite : un collègue sait en un coup d'œil ce qui existe, ce qui reste et combien ça coûte.

## Positioning

Des produits faits par des gens qu'on connaît, pas une boutique : du miel récolté au Rucher de Rimons par Bruno et Odile Claverie, des chocolats et des bougies faits main, montrés tels qu'ils sont, avec leur vrai stock.

## Operating Context

- Le lien est collé dans Slack : l'aperçu Open Graph (image 1200 × 630, titre, description) est la première vitrine.
- Paul met à jour `products.json` depuis le téléphone, dans l'éditeur web de GitHub, sans validation.
- Les offres de saison ont une date de fin (chocolats de Noël : commandes jusqu'au 11 décembre) et disparaissent seules.

## Capabilities and Constraints

- Une seule page, HTML/CSS/JS sans framework, sans dépendance ni build, hébergée sur GitHub Pages (repo public).
- Aucun numéro de téléphone, aucun formulaire, aucun système de contact ni de commande, aucune info de remise ou de paiement.
- Stock affiché en statuts (Dispo, Bientôt épuisé, Épuisé, Sur demande), jamais en quantités.
- Prix au kilo calculé ; grille dégressive pour le miel (1 pot 9 €, 2 pots 17 €, 3 pots 25 €, 6 pots 50 € + le 7e offert).
- `noindex` : le site n'est pas fait pour être trouvé sur Google.
- Non décidé : la liste des confitures (parfums, poids, prix).

## Brand Commitments

- Nom : buy-me-plane. Le site ne raconte pas l'histoire du nom.
- Origine du miel citable : Rucher de Rimons, Bruno et Odile Claverie (accord donné).

## Evidence on Hand

- Photos réelles (téléphone, lumière intérieure, qualité moyenne) : `img/ballotin-guinettes*.webp`, `img/ballotin-assortiment*.webp`, `img/bougies-cire-abeille*.webp`, et des sources hors repo (panier avec pots de miel étiquetés, bougies avec étiquettes de prix).
- Prix réels : chocolats (post Slack de Noël), miel (grille), 12 modèles de bougies (étiquettes).
- Pas de photo de confitures ni de miel seul ; pas de témoignages ni d'avis : ne pas en inventer.

## Product Principles

1. Disponibilité et prix d'abord : tout le reste est secondaire.
2. Vrai et à jour plutôt que joli et faux : statuts réels, photos réelles, aucun contenu inventé.
3. Pensé pour le pouce et pour un lien Slack ouvert en passant.
4. Mise à jour en quelques minutes depuis un téléphone, sans risque de casser la page.

## Accessibility & Inclusion

WCAG AA : contraste 4,5:1, badges avec un mot et pas seulement une couleur, cibles de 44 × 44 px, texte courant 16 px minimum, `prefers-reduced-motion` respecté. Objectif Lighthouse mobile ≥ 90 en performance et accessibilité.
