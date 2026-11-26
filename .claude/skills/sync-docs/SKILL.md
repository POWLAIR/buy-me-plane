---
name: sync-docs
description: Remet la documentation du dépôt en phase avec le code — conception, README, CLAUDE.md, docs techniques. À utiliser après un changement de comportement, d'architecture ou de commande, ou quand on demande de mettre la doc à jour.
---

# Synchroniser la doc avec le code

1. Repère ce qui a changé : `git diff <base>...HEAD --stat`, ou les commits depuis la dernière mise à jour de la doc (`git log -- docs/`).
2. Trouve les documents qui en parlent : `docs/`, `README.md`, `CLAUDE.md`, `.claude/rules/`, commentaires d'en-tête. Cherche les noms de fonctions, de commandes, de variables et de tables touchés.
3. Corrige ce qui est faux ou incomplet. Ne réécris pas ce qui est encore juste ; garde le ton et la structure de chaque document.
4. Une décision qui change la conception se reporte partout où elle est citée : `docs/conception.md`, ADR, `CLAUDE.md`. Si la conception de référence vit ailleurs (un doc Claude), signale qu'il faut la mettre à jour aussi.
5. Termine par la liste des fichiers modifiés, une ligne chacun, et ce que tu n'as pas pu vérifier.
