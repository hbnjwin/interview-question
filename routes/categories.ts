import { Hono } from "hono";
import { getDb } from "../db.ts";

const app = new Hono();

// List categories with question counts
app.get("/", (c) => {
  const db = getDb();
  const categories = db.prepare(`
    SELECT c.id, c.name, c.sort_order,
           COUNT(q.id) as question_count
    FROM categories c
    LEFT JOIN questions q ON q.category_id = c.id
    GROUP BY c.id
    ORDER BY c.sort_order
  `).all();

  return c.json(categories);
});

// Create category
app.post("/", async (c) => {
  const db = getDb();
  const { name, sort_order } = await c.req.json();

  if (!name) return c.json({ error: "name is required" }, 400);

  try {
    const result = db.prepare(
      "INSERT INTO categories (name, sort_order) VALUES (?, ?)"
    ).run(name, sort_order || 0);
    return c.json({ id: result.lastInsertRowid }, 201);
  } catch {
    return c.json({ error: "Category already exists" }, 409);
  }
});

// List tags with counts
app.get("/tags", (c) => {
  const db = getDb();
  const tags = db.prepare(`
    SELECT t.id, t.name, COUNT(qt.question_id) as usage_count
    FROM tags t
    LEFT JOIN question_tags qt ON qt.tag_id = t.id
    GROUP BY t.id
    ORDER BY usage_count DESC
  `).all();

  return c.json(tags);
});

export default app;
