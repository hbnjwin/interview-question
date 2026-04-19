import { Database } from "bun:sqlite";
import { join } from "path";

const DB_PATH = join(import.meta.dir, "data", "quiz.db");

let _db: Database | null = null;

export function getDb(): Database {
  if (_db) return _db;
  _db = new Database(DB_PATH, { create: true });
  _db.exec("PRAGMA journal_mode=WAL");
  _db.exec("PRAGMA foreign_keys=ON");
  migrate(_db);
  return _db;
}

function migrate(db: Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category_id INTEGER,
      difficulty INTEGER DEFAULT 0,
      source_file TEXT,
      source_section TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS question_tags (
      question_id INTEGER NOT NULL,
      tag_id INTEGER NOT NULL,
      PRIMARY KEY (question_id, tag_id),
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_questions_category ON questions(category_id);
    CREATE INDEX IF NOT EXISTS idx_question_tags_tag ON question_tags(tag_id);
  `);

  // FTS5 virtual table — default tokenizer, use LIKE for CJK search fallback
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS questions_fts USING fts5(
      title,
      content,
      content=questions,
      content_rowid=id
    );
  `);

  // Triggers to keep FTS in sync
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS questions_ai AFTER INSERT ON questions BEGIN
      INSERT INTO questions_fts(rowid, title, content)
      VALUES (new.id, new.title, new.content);
    END;

    CREATE TRIGGER IF NOT EXISTS questions_ad AFTER DELETE ON questions BEGIN
      INSERT INTO questions_fts(questions_fts, rowid, title, content)
      VALUES ('delete', old.id, old.title, old.content);
    END;

    CREATE TRIGGER IF NOT EXISTS questions_au AFTER UPDATE ON questions BEGIN
      INSERT INTO questions_fts(questions_fts, rowid, title, content) VALUES ('delete', old.id, old.title, old.content);
      INSERT INTO questions_fts(rowid, title, content)
      VALUES (new.id, new.title, new.content);
    END;
  `);

  // --- Phase 1: Content Enhancement ---

  // Question relations (related questions)
  db.exec(`
    CREATE TABLE IF NOT EXISTS question_relations (
      question_id INTEGER NOT NULL,
      related_id INTEGER NOT NULL,
      relation_type TEXT DEFAULT 'related',
      PRIMARY KEY (question_id, related_id),
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      FOREIGN KEY (related_id) REFERENCES questions(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_qrel_related ON question_relations(related_id);
  `);

  // Follow-up chains (interview drill-down)
  db.exec(`
    CREATE TABLE IF NOT EXISTS followups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL,
      parent_followup_id INTEGER,
      sort_order INTEGER DEFAULT 0,
      prompt TEXT NOT NULL,
      answer TEXT NOT NULL DEFAULT '',
      difficulty INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_followup_id) REFERENCES followups(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_followups_question ON followups(question_id);
    CREATE INDEX IF NOT EXISTS idx_followups_parent ON followups(parent_followup_id);
  `);

  // GitHub repositories linked to categories/questions
  db.exec(`
    CREATE TABLE IF NOT EXISTS repositories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      github_url TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      full_name TEXT NOT NULL,
      description TEXT,
      stars INTEGER DEFAULT 0,
      language TEXT,
      topics TEXT,
      category_id INTEGER,
      key_modules TEXT,
      notes TEXT,
      fetched_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );
    CREATE INDEX IF NOT EXISTS idx_repos_category ON repositories(category_id);
  `);

  // Link questions to repositories
  db.exec(`
    CREATE TABLE IF NOT EXISTS question_repos (
      question_id INTEGER NOT NULL,
      repo_id INTEGER NOT NULL,
      code_snippet TEXT,
      file_path TEXT,
      note TEXT,
      PRIMARY KEY (question_id, repo_id),
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      FOREIGN KEY (repo_id) REFERENCES repositories(id) ON DELETE CASCADE
    );
  `);

  // Add interview_level to questions if not exists
  try {
    db.exec(`ALTER TABLE questions ADD COLUMN interview_level TEXT DEFAULT ''`);
  } catch (_) { /* column already exists */ }

  // LLM providers table
  db.exec(`CREATE TABLE IF NOT EXISTS llm_providers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'openai_compat',
    base_url TEXT NOT NULL,
    api_key TEXT NOT NULL,
    model TEXT NOT NULL,
    azure_deployment TEXT DEFAULT '',
    azure_api_version TEXT DEFAULT '2025-04-01-preview',
    is_default INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // Seed default categories
  const seed = db.prepare("INSERT OR IGNORE INTO categories (name, sort_order) VALUES (?, ?)");
  const defaults: [string, number][] = [
    ["Java", 1], ["Spring", 2], ["Redis", 3], ["Kafka", 4],
    ["Nacos", 5], ["大宽表", 6], ["数据库", 7], ["系统设计", 8],
    ["数据标准", 9], ["微服务", 10], ["运维监控", 11],
    ["Python", 12], ["PHP", 13], ["小程序", 14], ["Vue", 15],
    ["Docker", 16], ["AI/大模型", 17], ["其他", 99],
  ];
  for (const [name, order] of defaults) {
    seed.run(name, order);
  }
}
