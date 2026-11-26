# buy-me-plane

Site vitrine statique, sans back-office, qui présente le miel, les confitures et les offres de saison que Paul vend. Un lien unique, partagé sur Slack et toujours à jour, remplace les longs messages.

**Conception complète : @docs/conception.md** — à relire avant toute fonctionnalité. En cas de doute entre le code et la conception, demander.

## Structure

```
<dossier>/   <rôle>
```

## Commandes

```bash
<commande>   # <ce qu'elle fait> ; la vérification complète doit passer avant tout commit
```

## Règles non négociables

- <règle métier ou technique qui ne se discute pas>

<!-- dogu:claude-md -->
## Conventions

- Code et identifiants en anglais ; doc, commits et issues en français.
- Compte GitHub : **POWLAIR**. Commits, push et PR se font avec ce compte : identité git locale `POWLAIR <114736502+POWLAIR@users.noreply.github.com>`, jamais l'adresse du `~/.gitconfig` global. Vérifier `git config user.email` et `gh auth status` avant de pousser.
- Branches `<type>/<issue>-<slug>`, Conventional Commits en français, une PR par issue avec `Closes #N`.
<!-- /dogu:claude-md -->

## Phase en cours

MVP : étapes 1 à 7 du plan de réalisation, une première version en ligne sur GitHub Pages avant les maquettes. Critère de fin : le lien est partagé avec le catalogue de Noël, bien avant le 11 décembre 2026. Ensuite : maquettes avec les skills de design (étapes 8 et 9).
