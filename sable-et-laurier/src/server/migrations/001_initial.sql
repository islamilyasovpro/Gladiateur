-- Joueurs : un invité n'a ni nom d'utilisateur ni mot de passe.
CREATE TABLE players (
  id            uuid PRIMARY KEY,
  username      text CHECK (username ~ '^[a-z0-9_-]{3,20}$'),
  password_hash text,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'banned')),
  status_reason text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  CHECK ((username IS NULL) = (password_hash IS NULL))
);
CREATE UNIQUE INDEX players_username ON players (username);
CREATE INDEX players_stale_guests ON players (last_seen_at) WHERE username IS NULL;

-- Seule l'empreinte du jeton est stockée : une fuite de la base ne donne accès à aucun compte.
CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,
  player_id  uuid NOT NULL REFERENCES players ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_player ON sessions (player_id);

CREATE TABLE gladiators (
  id             uuid PRIMARY KEY,
  player_id      uuid NOT NULL UNIQUE REFERENCES players ON DELETE CASCADE,
  name           text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 20),
  style          text NOT NULL,
  origin         text NOT NULL,
  behavior       text NOT NULL,
  appearance     jsonb NOT NULL,
  level          smallint NOT NULL CHECK (level >= 1),
  xp             integer NOT NULL CHECK (xp >= 0),
  gold           integer NOT NULL CHECK (gold >= 0),
  points         smallint NOT NULL CHECK (points >= 0),
  force          smallint NOT NULL CHECK (force >= 0),
  endurance      smallint NOT NULL CHECK (endurance >= 0),
  agilite        smallint NOT NULL CHECK (agilite >= 0),
  skills         text[] NOT NULL,
  pending_skills text[] NOT NULL DEFAULT '{}',
  equipped_item  uuid NOT NULL,
  wins           integer NOT NULL DEFAULT 0,
  losses         integer NOT NULL DEFAULT 0,
  offers         jsonb NOT NULL DEFAULT '[]',
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gladiators_matchmaking ON gladiators (level, updated_at DESC);

CREATE TABLE items (
  id           uuid PRIMARY KEY,
  gladiator_id uuid NOT NULL REFERENCES gladiators ON DELETE CASCADE,
  weapon       text NOT NULL,
  position     smallint NOT NULL
);
CREATE INDEX items_gladiator ON items (gladiator_id);

-- L'entrée complète du combat suffit à le recalculer : le déroulé n'est pas stocké.
CREATE TABLE fights (
  id           uuid PRIMARY KEY,
  gladiator_id uuid NOT NULL REFERENCES gladiators ON DELETE CASCADE,
  rival_id     uuid REFERENCES gladiators ON DELETE SET NULL,
  difficulty   text NOT NULL,
  input        jsonb NOT NULL,
  winner       smallint NOT NULL CHECK (winner IN (0, 1)),
  duration_ms  integer NOT NULL,
  digest       text NOT NULL,
  rewards      jsonb NOT NULL,
  created_at   timestamptz NOT NULL
);
CREATE INDEX fights_history ON fights (gladiator_id, created_at DESC);
CREATE INDEX fights_rival ON fights (rival_id) WHERE rival_id IS NOT NULL;

-- Journal en ajout seul : mouvements d'or, combats, connexions, sanctions.
CREATE TABLE audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id  uuid REFERENCES players ON DELETE CASCADE,
  kind       text NOT NULL,
  gold       integer NOT NULL DEFAULT 0,
  data       jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_player ON audit_log (player_id, id DESC);
