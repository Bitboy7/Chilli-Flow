CREATE TABLE daw_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
    daw TEXT NOT NULL COLLATE NOCASE,
    extension TEXT NOT NULL COLLATE NOCASE,
    file_path TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (daw, file_path)
);

CREATE INDEX idx_daw_templates_daw ON daw_templates(daw, name COLLATE NOCASE);
CREATE UNIQUE INDEX idx_daw_templates_one_default
    ON daw_templates(daw)
    WHERE is_default = 1;
