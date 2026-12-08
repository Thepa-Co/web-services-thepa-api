# web-services-thepa-api

API Express + TypeScript, base PostgreSQL hébergée sur Neon.

## Lancer l'API

1. Copier `.env.example` en `.env` et y mettre la `DATABASE_URL` Neon (Dashboard Neon > Connect).
2. Lancer :

```bash
docker compose up --build
```

L'API répond sur http://localhost:3000/health. Sans Docker : `npm install` puis `npm run dev`.

## Migrations

Les fichiers SQL vont dans `db/migrations/NNN_nom.sql` (ex. `001_create_users.sql`) et sont appliqués une seule fois, dans l'ordre.

```bash
npm run db:migrate                                   # en local
docker compose run --rm api npm run db:migrate:prod  # avec Docker
```

La base Neon est partagée : on ne modifie jamais une migration déjà appliquée, on en ajoute une nouvelle.

## Organisation du code

- `src/modules/<ressource>/` : `*.routes.ts` (HTTP), `*.service.ts` (règles métier), `*.repository.ts` (SQL)
- `src/db/` : pool `pg`, `withTransaction`, script de migration
- `src/errors/` + `src/middlewares/error-handler.ts` : erreurs au format RFC 7807 (`application/problem+json`)

Requêtes SQL : toujours paramétrées (`$1`, `$2`…), jamais de valeur insérée dans la chaîne.
