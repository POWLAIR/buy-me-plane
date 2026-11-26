# Git

- Identité : celle que le `CLAUDE.md` du projet exige (compte GitHub, `user.name` et `user.email` en config locale). Vérifie `git config user.email` et `gh auth status` avant de committer ou de pousser ; si ça ne correspond pas, arrête-toi et signale-le.
- Messages en Conventional Commits, en français : `type(portée): description` (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`).
- Aucune mention d'outil d'IA dans les messages, aucun `Co-authored-by` automatique.
- Ne committe ou ne pousse que sur demande, ou quand le skill en cours le prévoit (`implement-issue`) ; jamais de `push --force` sur la branche principale.
- Branches `<type>/<issue>-<slug>`, une PR par issue avec `Closes #<n>`.
