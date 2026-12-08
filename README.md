# web-services-thepa-api

API REST de **Thépa**, application de réservation de places de cinéma.
Node.js 20+ · Express 5 · PostgreSQL 16 · SQL écrit à la main avec `pg`.

## Lancer le projet

Prérequis : Node.js 20 ou plus, Docker.

```bash
cp .env.example .env          # configuration locale
docker compose up -d          # lance PostgreSQL
npm install
npm run db:migrate            # crée / met à jour les tables
npm run dev                   # API sur http://localhost:3000
```

Vérification : `GET http://localhost:3000/health` renvoie `{ "status": "ok" }`.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Démarre l'API et la redémarre à chaque modification |
| `npm start` | Démarre l'API |
| `npm run db:migrate` | Joue les migrations SQL pas encore appliquées |

## Organisation du code

```
db/migrations/        fichiers SQL numérotés (001_, 002_...), joués dans l'ordre
src/
  app.js              construction de l'application Express
  server.js           démarrage du serveur
  config.js           lecture des variables d'environnement
  routes.js           routes de la version 1, montées sous /v1
  errors.js           ApiError et raccourcis (notFound, conflict, badRequest)
  db/pool.js          pool de connexions, query(), withTransaction()
  db/migrate.js       exécution des migrations
  middlewares/        gestionnaire d'erreurs central (format RFC 7807)
  <ressource>/        une ressource = routes, service, repository
```

## Conventions

- **Une ressource par dossier** : `*.routes.js` (HTTP), `*.service.js` (règles métier), `*.repository.js` (SQL).
- **Requêtes SQL toujours paramétrées** (`$1`, `$2`...), jamais de concaténation.
- **Une nouvelle table = un nouveau fichier de migration** ; ne jamais modifier une migration déjà poussée.
- **Erreurs** : lancer une `ApiError` ; le gestionnaire central renvoie du `application/problem+json` (RFC 7807).
- **Secrets** : uniquement dans `.env`, jamais commité.

## Dépôts liés

- Documentation et journal : [thepa-docs](https://github.com/Thepa-Co/thepa-docs)
- Client web : [web-services-thepa-web-app](https://github.com/Thepa-Co/web-services-thepa-web-app)
- Client mobile : [web-services-thepa-mobile-app](https://github.com/Thepa-Co/web-services-thepa-mobile-app)
