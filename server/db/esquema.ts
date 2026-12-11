/**
 * Esquema de la base (Postgres). Se aplica solo al arrancar: todo es "IF NOT EXISTS".
 *
 * La foto completa del negocio (EstadoNegocio del contrato) vive en `negocio.estado` y SIEMPRE es el
 * resultado de aplicar sus eventos con el reductor compartido: así la interfaz y el servidor no pueden
 * contarse historias distintas. Lo que la interfaz no ve (perfil, lecturas, versiones, archivos, trabajos)
 * va aparte. Dueño: coordinador.
 */
export const ESQUEMA = `
CREATE TABLE IF NOT EXISTS negocio (
  id        TEXT PRIMARY KEY,
  slug      TEXT,
  estado    JSONB NOT NULL,
  perfil    JSONB NOT NULL DEFAULT '{}'::jsonb,
  lecturas  JSONB NOT NULL DEFAULT '{}'::jsonb,
  interno   JSONB NOT NULL DEFAULT '{}'::jsonb,
  creado    DOUBLE PRECISION NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS negocio_slug ON negocio (slug) WHERE slug IS NOT NULL;
CREATE INDEX IF NOT EXISTS negocio_creado ON negocio (creado);

CREATE TABLE IF NOT EXISTS evento (
  negocio_id TEXT NOT NULL,
  id         INTEGER NOT NULL,
  tipo       TEXT NOT NULL,
  datos      JSONB NOT NULL,
  creado_en  TEXT NOT NULL,
  PRIMARY KEY (negocio_id, id)
);

CREATE TABLE IF NOT EXISTS version (
  entregable_id TEXT NOT NULL,
  numero        INTEGER NOT NULL,
  negocio_id    TEXT NOT NULL,
  tipo          TEXT NOT NULL,
  contenido     JSONB,
  kit           JSONB,
  nota          JSONB,
  comentario    TEXT,
  creado_en     TEXT NOT NULL,
  PRIMARY KEY (entregable_id, numero)
);
CREATE INDEX IF NOT EXISTS version_negocio ON version (negocio_id);

CREATE TABLE IF NOT EXISTS publicado (
  slug          TEXT NOT NULL,
  tipo          TEXT NOT NULL,
  negocio_id    TEXT NOT NULL,
  entregable_id TEXT NOT NULL,
  numero        INTEGER NOT NULL,
  publicado_en  TEXT NOT NULL,
  PRIMARY KEY (slug, tipo)
);

CREATE TABLE IF NOT EXISTS hilo_ia (
  negocio_id TEXT NOT NULL,
  hilo       TEXT NOT NULL,
  mensajes   JSONB NOT NULL,
  PRIMARY KEY (negocio_id, hilo)
);

CREATE TABLE IF NOT EXISTS archivo (
  id         TEXT PRIMARY KEY,
  negocio_id TEXT NOT NULL,
  nombre     TEXT NOT NULL,
  mime       TEXT NOT NULL,
  peso       INTEGER NOT NULL,
  origen     TEXT NOT NULL,
  fuente_url TEXT,
  bytes      BYTEA NOT NULL,
  creado     DOUBLE PRECISION NOT NULL
);
CREATE INDEX IF NOT EXISTS archivo_negocio ON archivo (negocio_id);

CREATE TABLE IF NOT EXISTS trabajo (
  id          TEXT PRIMARY KEY,
  negocio_id  TEXT NOT NULL,
  tipo        TEXT NOT NULL,
  hormiga     TEXT,
  objetivo_id TEXT,
  carril      TEXT NOT NULL,
  clase       TEXT NOT NULL,
  datos       JSONB NOT NULL,
  estado      TEXT NOT NULL,
  intentos    INTEGER NOT NULL DEFAULT 0,
  error       TEXT,
  uso         JSONB,
  creado      DOUBLE PRECISION NOT NULL,
  tomado      DOUBLE PRECISION,
  terminado   DOUBLE PRECISION
);
CREATE INDEX IF NOT EXISTS trabajo_negocio ON trabajo (negocio_id, estado);

CREATE TABLE IF NOT EXISTS aprobacion (
  negocio_id    TEXT NOT NULL,
  entregable_id TEXT,
  numero        INTEGER,
  accion        TEXT NOT NULL,
  comentario    TEXT,
  creado_en     TEXT NOT NULL
);
`;
