---
name: verifier
description: Lance l'équivalent local de la CI (lint, types, tests, build) et rapporte le vrai code retour. À utiliser avant d'annoncer qu'un changement est fini, prêt à committer, ou que la CI passera.
---

# Vérifier avant d'annoncer « fini »

1. Trouve la vérification du projet, dans cet ordre :
   - la commande que `CLAUDE.md` exige avant un commit ;
   - les étapes de `.github/workflows/*.yml` (ou de la CI du projet) ;
   - les scripts `check`, `lint`, `typecheck`, `test`, `build` de `package.json`, ou leurs équivalents (`Makefile`, `pyproject.toml`).
2. Lance-la telle quelle, depuis la racine du projet. Si la CI tourne dans des conteneurs, lance les mêmes commandes dans le même conteneur (`docker compose run …`).
3. Rapporte le résultat réel : commande, code retour, premières erreurs. Ne résume jamais un échec en succès, et ne dis pas « devrait passer » sans l'avoir lancé.
4. En cas d'échec, corrige ce qui relève du changement en cours, relance, et signale à part ce qui échouait déjà avant.
5. Si une étape ne peut pas tourner en local (secret absent, service externe), dis-le explicitement au lieu de la sauter en silence.
