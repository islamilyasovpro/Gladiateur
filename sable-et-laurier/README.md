# Sable & Laurier

Jeu web de duels de gladiateurs. On prépare son combattant, on choisit un adversaire et une consigne, puis on regarde le combat automatique. La conception complète est dans le [document de conception](https://claude.ai/artifact/EiPL49SgLvk1YCZX3XrNxW).

## Lancer le jeu

Il faut Node.js 22 ou plus. Aucune base de données à installer : en développement, PGlite (PostgreSQL embarqué) écrit dans `data/dev`.

```sh
npm install
npm run dev          # http://localhost:5173
```

| Commande | Effet |
| --- | --- |
| `npm test` | Tests du moteur, des règles, de l'équilibre et de l'API |
| `npm run typecheck` | Vérification des types |
| `npm run build` puis `npm run test:e2e` | Parcours complet dans un navigateur (la première fois : `npx playwright install chromium`) |
| `npm run balance` | Mesure l'équilibre des styles, consignes, armes et compétences |
| `npm run build:demo` | Page unique sans serveur, `dist/demo/index.html`, sauvegarde dans le navigateur |
| `npm run admin -- voir <compte>` | Modération : `voir`, `suspendre`, `bannir`, `retablir` (après `build`, avec `DATABASE_URL`) |

Pour lancer les tests d'API sur un vrai PostgreSQL : `TEST_DATABASE_URL=postgres://… npm test`.

## Organisation

- `src/shared/` : le jeu lui-même, sans réseau ni écran. Utilisé par le serveur **et** par le navigateur.
  - `balance.ts` : toutes les valeurs d'équilibrage. `content.ts` : styles, armes, compétences, textes.
  - `engine.ts` : simulation de combat déterministe. `rules.ts` : création, niveaux, équipement, gains.
  - `game.ts` : cas d'usage branchés sur une interface de stockage. `analysis.ts` : explication du résultat.
- `src/server/` : API Fastify, comptes, sessions, stockage PostgreSQL et migrations.
- `src/client/` : interface React. `art/` dessine (SVG), `fight/` anime, `audio.ts` synthétise les sons, `fr.ts` contient les messages.
- `tests/` : tests automatiques. `tools/` : développement, construction, mesure d'équilibre.

## Règles à respecter en modifiant le jeu

- Le client n'envoie que des intentions (« combattre l'offre X »). Tout gain se calcule dans `rules.ts`, côté serveur.
- Le moteur ne doit utiliser ni `Math.random`, ni l'heure, ni `Math.pow`, `exp` ou `sin` : leur résultat peut varier d'un navigateur à l'autre.
- Tout changement qui modifie un déroulé de combat demande d'augmenter `ENGINE_VERSION`. Un test échoue pour le rappeler.

## Mettre en ligne

L'image Docker contient l'interface et le serveur. Il faut un hébergeur de conteneurs, une base PostgreSQL 14 ou plus et HTTPS.

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | Obligatoire. Les migrations s'appliquent au démarrage |
| `TRUST_PROXY=1` | À mettre derrière un répartiteur de charge, sinon la limite de requêtes s'applique à tous les joueurs ensemble. À ne pas mettre si le serveur est exposé directement |
| `PORT` | 3000 par défaut |
| `DB_POOL` | Connexions à la base, 10 par défaut |
| `COOKIE_INSECURE=1` | Essai local sans HTTPS seulement |

Activer les sauvegardes automatiques chez l'hébergeur de la base et tester une restauration avant l'ouverture. À la main : `pg_dump "$DATABASE_URL" -Fc -f laurier.dump`, puis `pg_restore`.

## Limites connues

- Un compte a un seul gladiateur, et le niveau s'arrête à 10.
- Un mot de passe perdu ne peut pas être récupéré, car aucune adresse e-mail n'est demandée.
- La limite de requêtes est gardée en mémoire : avec plusieurs serveurs, il faudra un stockage partagé.
- Les noms de gladiateurs ne passent par aucun filtre de grossièretés.
