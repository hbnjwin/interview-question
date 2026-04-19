import { Hono } from "hono";
import { getDb } from "../db.ts";

const app = new Hono();

// Get followups for a question (tree structure)
app.get("/:questionId", (c) => {
  const db = getDb();
  const questionId = Number(c.req.param("questionId"));

  const followups = db.prepare(`
    SELECT * FROM followups
    WHERE question_id = ?
    ORDER BY sort_order, id
  `).all(questionId) as any[];

  // Build tree
  const map = new Map<number, any>();
  const roots: any[] = [];
  for (const f of followups) {
    f.children = [];
    map.set(f.id, f);
  }
  for (const f of followups) {
    if (f.parent_followup_id && map.has(f.parent_followup_id)) {
      map.get(f.parent_followup_id).children.push(f);
    } else {
      roots.push(f);
    }
  }

  return c.json(roots);
});

// Create followup
app.post("/:questionId", async (c) => {
  const db = getDb();
  const questionId = Number(c.req.param("questionId"));
  const { prompt, answer, parent_followup_id, difficulty, sort_order } = await c.req.json();

  if (!prompt) return c.json({ error: "prompt is required" }, 400);

  const result = db.prepare(`
    INSERT INTO followups (question_id, parent_followup_id, sort_order, prompt, answer, difficulty)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(questionId, parent_followup_id || null, sort_order || 0, prompt, answer || "", difficulty || 0);

  return c.json({ id: result.lastInsertRowid }, 201);
});

// Update followup
app.put("/item/:id", async (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  const { prompt, answer, difficulty, sort_order } = await c.req.json();

  db.prepare(`
    UPDATE followups SET
      prompt = COALESCE(?, prompt),
      answer = COALESCE(?, answer),
      difficulty = COALESCE(?, difficulty),
      sort_order = COALESCE(?, sort_order)
    WHERE id = ?
  `).run(prompt || null, answer || null, difficulty ?? null, sort_order ?? null, id);

  return c.json({ ok: true });
});

// Delete followup
app.delete("/item/:id", (c) => {
  const db = getDb();
  const id = Number(c.req.param("id"));
  db.prepare("DELETE FROM followups WHERE id = ?").run(id);
  return c.json({ ok: true });
});

export default app;
