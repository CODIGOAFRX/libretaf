-- Cuentas, sesiones del navegador, claves de API para agentes y límites por IP o por clave.
-- Las tareas y las notas no viven aquí: cada cuenta tiene su Durable Object (src/libreta.js).

CREATE TABLE users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL DEFAULT '',
    pass_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    tz TEXT NOT NULL DEFAULT 'Europe/Madrid',
    created INTEGER NOT NULL
);

-- El id es el SHA-256 del token de la cookie: si se filtra la tabla, no sirve para entrar.
CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created INTEGER NOT NULL,
    last_seen INTEGER NOT NULL,
    agent TEXT
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Igual con las claves: se guarda su SHA-256 y los últimos 4 caracteres para reconocerla.
CREATE TABLE api_keys (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key_hash TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL,
    hint TEXT NOT NULL,
    created INTEGER NOT NULL,
    last_used INTEGER
);
CREATE INDEX api_keys_user ON api_keys(user_id);

CREATE TABLE throttle (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    reset INTEGER NOT NULL
);
