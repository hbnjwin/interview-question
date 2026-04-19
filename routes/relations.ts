import { Hono } from "hono";
import { getDb } from "../db.ts";

const app = new Hono();

// Get related questions
app.get("/:questionId", (c) => {
  const db = getDb();
  const questionId = Number(c.req.param("questionId"));

  const related = db.prepare(`
    SELECT q.id, q.title, q.difficulty, c.name as category_name, qr.relation_type
    FROM question_relations qr
    JOIN questions q ON q.id = qr.related_id
    LEFT JOIN categories c ON c.id = q.category_id
    WHERE qr.question_id = ?
    UNION
    SELECT q.id, q.title, q.difficulty, c.name as category_name, qr.relation_type
    FROM question_relations qr
    JOIN questions q ON q.id = qr.question_id
    LEFT JOIN categories c ON c.id = q.category_id
    WHERE qr.related_id = ?
  `).all(questionId, questionId);

  return c.json(related);
});

// Add relation
app.post("/", async (c) => {
  const db = getDb();
  const { question_id, related_id, relation_type } = await c.req.json();

  if (!question_id || !related_id) return c.json({ error: "question_id and related_id required" }, 400);
  if (question_id === related_id) return c.json({ error: "cannot relate to self" }, 400);

  // Ensure consistent ordering to avoid duplicates
  const [a, b] = question_id < related_id ? [question_id, related_id] : [related_id, question_id];

  try {
    db.prepare(`
      INSERT OR IGNORE INTO question_relations (question_id, related_id, relation_type)
      VALUES (?, ?, ?)
    `).run(a, b, relation_type || "related");
    return c.json({ ok: true }, 201);
  } catch {
    return c.json({ error: "relation already exists" }, 409);
  }
});

// Remove relation
app.delete("/", async (c) => {
  const db = getDb();
  const { question_id, related_id } = await c.req.json();

  db.prepare(`
    DELETE FROM question_relations
    WHERE (question_id = ? AND related_id = ?) OR (question_id = ? AND related_id = ?)
  `).run(question_id, related_id, related_id, question_id);

  return c.json({ ok: true });
});

// Auto-suggest related questions based on shared tags and category
app.get("/:questionId/suggest", (c) => {
  const db = getDb();
  const questionId = Number(c.req.param("questionId"));

  const suggestions = db.prepare(`
    SELECT q.id, q.title, q.difficulty, c.name as category_name,
           COUNT(DISTINCT shared_tag.tag_id) as shared_tags,
           CASE WHEN q.category_id = src.category_id THEN 1 ELSE 0 END as same_category
    FROM questions q
    LEFT JOIN categories c ON c.id = q.category_id
    CROSS JOIN questions src ON src.id = ?
    LEFT JOIN question_tags qt ON qt.question_id = q.id
    LEFT JOIN question_tags src_qt ON src_qt.question_id = src.id AND src_qt.tag_id = qt.tag_id
    LEFT JOIN question_tags shared_tag ON shared_tag.question_id = q.id
      AND shared_tag.tag_id IN (SELECT tag_id FROM question_tags WHERE question_id = ?)
    WHERE q.id != ?
      AND q.id NOT IN (
        SELECT related_id FROM question_relations WHERE question_id = ?
        UNION SELECT question_id FROM question_relations WHERE related_id = ?
      )
    GROUP BY q.id
    HAVING shared_tags > 0 OR same_category = 1
    ORDER BY shared_tags DESC, same_category DESC
    LIMIT 10
  `).all(questionId, questionId, questionId, questionId, questionId);

  return c.json(suggestions);
});

export default app;
