# web-services-thepa-api

API Express + TypeScript, base PostgreSQL hébergée sur Neon.

## Lancer l'API

1. Copier `.env.example` en `.env` et y mettre la `DATABASE_URL` Neon (Dashboard Neon > Connect).
2. Lancer :

```bash
docker compose up --build
```

L'API répond sur http://localhost:3000/health. Sans Docker : `npm install` puis `npm run dev`.

Les ressources sont servies sous `/api/v1` (ex. `/api/v1/users`).

## Migrations

Les fichiers SQL vont dans `db/migrations/NNN_nom.sql` (ex. `001_create_users.sql`) et sont appliqués une seule fois, dans l'ordre.

```bash
npm run db:migrate                                   # en local
docker compose run --rm api npm run db:migrate:prod  # avec Docker
```

La base Neon est partagée : on ne modifie jamais une migration déjà appliquée, on en ajoute une nouvelle.

## Tests

Les tests (Vitest + Supertest) tournent sur une base PostgreSQL jetable lancée par
[Testcontainers](https://testcontainers.com/) : ils ne touchent jamais à la base Neon.

### Prérequis

- **Node 24** ou plus (voir `.nvmrc`). Avec une version plus ancienne, `npm ci` refuse l'installation (`engine-strict` dans `.npmrc`).
- **Docker démarré** (Docker Desktop sous Windows et macOS). Testcontainers télécharge l'image `postgres:17` au premier lancement, ce qui prend un peu plus de temps.
- Pas besoin de fichier `.env` : l'URL de la base de test est fournie par le conteneur.

### Commandes

```bash
npm ci                  # installe les dépendances exactes du package-lock.json
npm test                # lance toute la suite une fois
npm run test:watch      # relance les tests à chaque modification
npm run test:coverage   # suite complète + rapport de couverture (dossier coverage/)
```

`npm test` démarre un conteneur Postgres, applique les migrations de `db/migrations`, puis vide les tables
avant chaque test (`resetDb()` dans `tests/helpers/db.ts`). Le conteneur est arrêté à la fin, même en cas d'échec.

- `tests/*.test.ts` : tests d'intégration des routes HTTP, sur la vraie base
- `tests/unit/` : tests unitaires (schémas Zod, services avec repository simulé)

### Problèmes connus

- `Error: Could not find a working container runtime strategy` : Docker n'est pas lancé. Démarrer Docker Desktop, attendre qu'il soit prêt (`docker info` répond), puis relancer `npm test`.
- `npm warn install-scripts … esbuild, protobufjs, ssh2` pendant `npm ci` : simple avertissement de npm 11, les tests passent sans approuver ces scripts.

## Organisation du code

- `src/<ressource>/` : `*.route.ts` (HTTP), `*.service.ts` (règles métier), `*.repository.ts` (SQL), `*.schema.ts` (validation Zod)
- `src/db/` : pool `pg`, `withTransaction`, script de migration
- `src/errors/` + `src/middlewares/error-handler.ts` : erreurs au format RFC 7807 (`application/problem+json`)

Requêtes SQL : toujours paramétrées (`$1`, `$2`…), jamais de valeur insérée dans la chaîne.

## Utilisateurs

Les routes utilisateurs sont disponibles sous `/api/v1/users` et `/v1/users`.

## Films

`GET /api/v1/movies`, `GET /api/v1/movies/:id`, `POST /api/v1/movies`,
`PATCH /api/v1/movies/:id` et `DELETE /api/v1/movies/:id`.
Les routes `/v1/movies` restent disponibles pour compatibilité.
Les identifiants sont des chaînes générées par l'API. La création attend un JSON avec
`title`, `duration` (entier positif en minutes), `genre`, `releaseDate` (date `YYYY-MM-DD`) et `synopsis`.
Le PATCH accepte ces mêmes champs facultatifs. La création répond 201, la suppression 204
et un film inexistant 404.

Les paramètres de liste `city`, `genre`, `date`, `sort`, `page` et `limit` présents dans
Postman ne sont pas encore pris en charge : toute requête avec paramètres est rejetée en 400.
