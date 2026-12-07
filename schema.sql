CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  categoria TEXT NOT NULL DEFAULT '',
  precio_final INTEGER NOT NULL,
  precio_minimo INTEGER NOT NULL,
  precio_sugerido_min INTEGER,
  precio_sugerido_max INTEGER,
  precio_confirmado INTEGER NOT NULL DEFAULT 0,
  cantidad INTEGER NOT NULL DEFAULT 1,
  fotos TEXT NOT NULL DEFAULT '[]',
  estado TEXT NOT NULL DEFAULT 'disponible' CHECK (estado IN ('disponible','vendido','oculto')),
  fecha_creacion TEXT NOT NULL,
  fecha_actualizacion TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_estado ON products(estado);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS login_attempts (
  ip TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  first_attempt INTEGER NOT NULL,
  last_attempt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS photo_uploads (
  key TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_photo_uploads_created ON photo_uploads(created_at);