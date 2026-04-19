import { Hono } from "hono";
import { getDb } from "../db.ts";

const app = new Hono();

// List repos, optionally by category
app.get("/", (c) => {
  const db = getDb();
  const categoryId = c.req.query("category_id");

  let sql = `
    SELECT r.*, c.name as category_name,
           COUNT(qr.question_id) as linked_questions
    FROM repositories r
    LEFT JOIN categories c ON c.id = r.category_id
    LEFT JOIN question_repos qr ON qr.repo_id = r.id
  `;
  const params: any[] = [];
  if (categoryId) {
    sql += " WHERE r.category_id = ?";
    params.push(Number(categoryId));
  }
  sql += " GROUP BY r.id ORDER BY r.stars DESC";

  return c.json(db.prepare(sql).all(...params));
});

// Get single repo with linked questions
app.get("/:id", (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));

  const repo = db.prepare(`
    SELECT r.*, c.name as category_name
    FROM repositories r
    LEFT JOIN categories c ON c.id = r.category_id
    WHERE r.id = ?
  `).get(id) as any;

  if (!repo) return c.json({ error: "Not found" }, 404);

  repo.linked_questions = db.prepare(`
    SELECT q.id, q.title, qr.code_snippet, qr.file_path, qr.note
    FROM question_repos qr
    JOIN questions q ON q.id = qr.question_id
    WHERE qr.repo_id = ?
  `).all(id);

  return c.json(repo);
});

// Add repo manually
app.post("/", async (c) => {
  const db = getDb();
  const body = await c.req.json();
  const { github_url, name, full_name, description, stars, language, topics, category_id, key_modules, notes } = body;

  if (!github_url || !name) return c.json({ error: "github_url and name required" }, 400);

  try {
    const result = db.prepare(`
      INSERT INTO repositories (github_url, name, full_name, description, stars, language, topics, category_id, key_modules, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(github_url, name, full_name || name, description || "", stars || 0, language || "", 
           JSON.stringify(topics || []), category_id || null, key_modules || "", notes || "");
    return c.json({ id: result.lastInsertRowid }, 201);
  } catch {
    return c.json({ error: "Repository already exists" }, 409);
  }
});

// Link question to repo
app.post("/:repoId/link", async (c) => {
  const db = getDb();
  const repoId = Number(c.req.param("repoId"));
  const { question_id, code_snippet, file_path, note } = await c.req.json();

  if (!question_id) return c.json({ error: "question_id required" }, 400);

  db.prepare(`
    INSERT OR REPLACE INTO question_repos (question_id, repo_id, code_snippet, file_path, note)
    VALUES (?, ?, ?, ?, ?)
  `).run(question_id, repoId, code_snippet || null, file_path || null, note || null);

  return c.json({ ok: true }, 201);
});

// Unlink question from repo
app.delete("/:repoId/link/:questionId", (c) => {
  const db = getDb();
  const repoId = Number(c.req.param("repoId"));
  const questionId = Number(c.req.param("questionId"));
  db.prepare("DELETE FROM question_repos WHERE question_id = ? AND repo_id = ?").run(questionId, repoId);
  return c.json({ ok: true });
});

// Delete repo
app.delete("/:id", (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  db.prepare("DELETE FROM repositories WHERE id = ?").run(id);
  return c.json({ ok: true });
});

export default app;
