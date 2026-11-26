---
name: revue
description: Revue qualitative d'un changement implémenté — conformité à l'issue et à la conception, tests présents et pertinents, simplicité, pièges évidents. Produit un rapport d'anomalies actionnable. À utiliser après une implémentation, avant la PR ou le merge.
disable-model-invocation: true
---

# Revue d'un changement

Le but n'est pas la perfection : le changement fait ce qui est demandé, ni plus ni moins, il est testé, et il ne cache pas de piège.

1. **Ce qui était demandé** : l'issue (`gh issue view <n>`) ou la demande, et la section concernée de `docs/conception.md`. Sans spec, dis-le dans le rapport.
2. **Le périmètre** : `git diff <branche-de-base>...HEAD --stat`, puis le diff complet. Range les fichiers en code, tests, config et docs.
3. **Les outils du projet** : lance la vérification que `CLAUDE.md` indique (lint, types, tests). Ne suppose pas une chaîne d'outils : lis la config.
4. **Les tests** : chaque critère d'acceptation a-t-il un test ? Un bug corrigé a-t-il le test qui le reproduisait ? Les tests vérifient-ils un comportement plutôt qu'une implémentation ?
5. **La simplicité** : code mort, abstraction prématurée, duplication, gestion d'erreur vide, nommage trompeur.
6. **Les pièges** : sécurité (entrées non validées, secrets, droits), données (migrations, suppressions), concurrence, régressions sur l'existant.

Quand un point est douteux, pose la question au lieu de deviner.

## Rapport

| Gravité | Fichier:ligne | Problème | Correction proposée |
| --- | --- | --- | --- |

Gravités : **bloquant** (bug, faille, critère non rempli), **important** (test manquant, dette réelle), **mineur** (lisibilité). Termine par un verdict en une ligne : prêt, prêt après corrections, ou à reprendre.
