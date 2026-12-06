import type { Migration } from "./migrate";

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "fase1",
    statements: [
      `CREATE TABLE IF NOT EXISTS media_items (
        id INTEGER PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('pdf','video_local','audio_local','youtube')),
        title TEXT NOT NULL,
        path TEXT NOT NULL UNIQUE,
        folder TEXT,
        last_position REAL NOT NULL DEFAULT 0,
        total_units REAL,
        status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','done')),
        is_missing INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS collections (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('folder','manual')),
        description TEXT,
        UNIQUE (kind, description)
      )`,
      `CREATE TABLE IF NOT EXISTS collection_items (
        collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
        media_id INTEGER NOT NULL REFERENCES media_items(id) ON DELETE CASCADE,
        position INTEGER NOT NULL,
        PRIMARY KEY (collection_id, media_id)
      )`,
      `CREATE TABLE IF NOT EXISTS routine_templates (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        markdown TEXT NOT NULL DEFAULT '',
        is_active INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS routine_blocks (
        id INTEGER PRIMARY KEY,
        template_id INTEGER NOT NULL REFERENCES routine_templates(id) ON DELETE CASCADE,
        day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
        time TEXT,
        title TEXT NOT NULL,
        link_kind TEXT,
        link_target TEXT,
        link_anchor TEXT,
        block_key TEXT NOT NULL,
        position INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS daily_entries (
        id INTEGER PRIMARY KEY,
        date TEXT NOT NULL,
        template_id INTEGER,
        block_key TEXT,
        source TEXT NOT NULL CHECK (source IN ('routine','quick')),
        time TEXT,
        title TEXT NOT NULL,
        link_kind TEXT,
        link_target TEXT,
        link_anchor TEXT,
        completed INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT,
        seconds_spent INTEGER NOT NULL DEFAULT 0,
        UNIQUE (date, template_id, block_key)
      )`,
      `CREATE TABLE IF NOT EXISTS study_sessions (
        id INTEGER PRIMARY KEY,
        entry_id INTEGER REFERENCES daily_entries(id) ON DELETE SET NULL,
        activity TEXT NOT NULL CHECK (activity IN ('pdf','video','audio','anki','custom')),
        started_at TEXT NOT NULL,
        seconds INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
      "CREATE INDEX IF NOT EXISTS idx_daily_entries_date ON daily_entries(date)",
    ],
  },
  {
    version: 2,
    name: "fase2",
    statements: [
      // Sin ON DELETE CASCADE: las respuestas y notas sobreviven aunque el recurso desaparezca.
      `CREATE TABLE IF NOT EXISTS pdf_annotations (
        id INTEGER PRIMARY KEY,
        media_id INTEGER NOT NULL,
        page INTEGER NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('text','highlight')),
        rects_json TEXT NOT NULL,
        text TEXT,
        color TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      "CREATE INDEX IF NOT EXISTS pdf_annotations_page ON pdf_annotations(media_id, page)",
      `CREATE TABLE IF NOT EXISTS study_notes (
        key TEXT PRIMARY KEY,
        body TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      {
        sql: "ALTER TABLE media_items ADD COLUMN removed INTEGER NOT NULL DEFAULT 0",
        skipIf: "SELECT 1 FROM pragma_table_info('media_items') WHERE name = 'removed'",
      },
    ],
  },
];
