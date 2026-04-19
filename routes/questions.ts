import { Hono } from "hono";
import { getDb } from "../db.ts";
import { searchQuestions } from "../services/search.ts";

const app = new Hono();

// List questions with search/filter
app.get("/", (c) => {
  const q = c.req.query("q");
  const category_id = c.req.query("category_id");
  const tag = c.req.query("tag");
  const page = c.req.query("page");
  const limit = c.req.query("limit");

  const result = searchQuestions({
    q: q || undefined,
    category_id: category_id ? Number(category_id) : undefined,
    tag: tag || undefined,
    page: page ? Number(page) : 1,
    limit: limit ? Number(limit) : 20,
  });

  return c.json(result);
});

// Get single question
app.get("/:id", (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));

  const question = db.prepare(`
    SELECT q.*, c.name as category_name
    FROM questions q
    LEFT JOIN categories c ON c.id = q.category_id
    WHERE q.id = ?
  `).get(id) as any;

  if (!question) return c.json({ error: "Not found" }, 404);

  question.tags = (db.prepare(`
    SELECT t.name FROM tags t
    JOIN question_tags qt ON qt.tag_id = t.id
    WHERE qt.question_id = ?
  `).all(id) as any[]).map((r) => r.name);

  return c.json(question);
});

// Create question
app.post("/", async (c) => {
  const db = getDb();
  const body = await c.req.json();
  const { title, content, category_id, difficulty, tags } = body;

  if (!title || !content) {
    return c.json({ error: "title and content are required" }, 400);
  }

  const result = db.prepare(`
    INSERT INTO questions (title, content, category_id, difficulty)
    VALUES (?, ?, ?, ?)
  `).run(title, content, category_id || null, difficulty || 0);

  const questionId = result.lastInsertRowid;

  // Handle tags
  if (tags && Array.isArray(tags)) {
    attachTags(db, Number(questionId), tags);
  }

  return c.json({ id: questionId }, 201);
});

// Update question
app.put("/:id", async (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const body = await c.req.json();
  const { title, content, category_id, difficulty, tags } = body;

  db.prepare(`
    UPDATE questions SET
      title = COALESCE(?, title),
      content = COALESCE(?, content),
      category_id = COALESCE(?, category_id),
      difficulty = COALESCE(?, difficulty),
      updated_at = datetime('now')
    WHERE id = ?
  `).run(title || null, content || null, category_id ?? null, difficulty ?? null, id);

  if (tags && Array.isArray(tags)) {
    db.prepare("DELETE FROM question_tags WHERE question_id = ?").run(id);
    attachTags(db, id, tags);
  }

  return c.json({ ok: true });
});

// Delete question
app.delete("/:id", (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  db.prepare("DELETE FROM questions WHERE id = ?").run(id);
  return c.json({ ok: true });
});

function attachTags(db: any, questionId: number, tagNames: string[]) {
  const insertTag = db.prepare("INSERT OR IGNORE INTO tags (name) VALUES (?)");
  const getTagId = db.prepare("SELECT id FROM tags WHERE name = ?");
  const linkTag = db.prepare("INSERT OR IGNORE INTO question_tags (question_id, tag_id) VALUES (?, ?)");

  for (const name of tagNames) {
    const trimmed = name.trim().toLowerCase();
    if (!trimmed) continue;
    insertTag.run(trimmed);
    const tag = getTagId.get(trimmed) as any;
    if (tag) linkTag.run(questionId, tag.id);
  }
}

export default app;
