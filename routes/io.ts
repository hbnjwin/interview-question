import { Hono } from "hono";
import { getDb } from "../db.ts";
import { parseWhole, parseSections } from "../services/parser.ts";

const app = new Hono();

// Import markdown file via upload
app.post("/import", async (c) => {
  const formData = await c.req.formData();
  const file = formData.get("file") as File | null;
  const mode = (formData.get("mode") as string) || "whole"; // "whole" or "sections"
  const categoryId = formData.get("category_id") as string | null;

  if (!file) return c.json({ error: "No file uploaded" }, 400);

  const content = await file.text();
  const filename = file.name || "untitled.md";

  let questions;
  if (mode === "sections") {
    questions = parseSections(content, filename);
  } else {
    questions = [parseWhole(content, filename)];
  }

  const db = getDb();
  const insertQ = db.prepare(`
    INSERT INTO questions (title, content, category_id, source_file, source_section)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertTag = db.prepare("INSERT OR IGNORE INTO tags (name) VALUES (?)");
  const getTagId = db.prepare("SELECT id FROM tags WHERE name = ?");
  const linkTag = db.prepare("INSERT OR IGNORE INTO question_tags (question_id, tag_id) VALUES (?, ?)");
  const getCategoryByName = db.prepare("SELECT id FROM categories WHERE name = ?");

  let imported = 0;

  for (const q of questions) {
    // Determine category
    let catId: number | null = categoryId ? Number(categoryId) : null;
    if (!catId && q.suggestedCategory) {
      const cat = getCategoryByName.get(q.suggestedCategory) as any;
      if (cat) catId = cat.id;
    }

    const result = insertQ.run(q.title, q.content, catId, filename, q.title);
    const questionId = Number(result.lastInsertRowid);

    // Attach tags
    for (const tag of q.tags) {
      insertTag.run(tag);
      const t = getTagId.get(tag) as any;
      if (t) linkTag.run(questionId, t.id);
    }

    imported++;
  }

  return c.json({ imported, total: questions.length });
});

// Export questions
app.get("/export", (c) => {
  const db = getDb();
  const format = c.req.query("format") || "json";
  const categoryId = c.req.query("category_id");
  const tag = c.req.query("tag");

  let where: string[] = [];
  let joins = "";
  let params: any[] = [];

  if (categoryId) {
    where.push("q.category_id = ?");
    params.push(Number(categoryId));
  }
  if (tag) {
    joins = "JOIN question_tags qt ON qt.question_id = q.id JOIN tags t ON t.id = qt.tag_id";
    where.push("t.name = ?");
    params.push(tag);
  }

  const whereClause = where.length ? "WHERE " + where.join(" AND ") : "";

  const questions = db.prepare(`
    SELECT DISTINCT q.*, c.name as category_name
    FROM questions q
    LEFT JOIN categories c ON c.id = q.category_id
    ${joins}
    ${whereClause}
    ORDER BY q.id
  `).all(...params) as any[];

  // Attach tags
  const tagStmt = db.prepare(`
    SELECT t.name FROM tags t
    JOIN question_tags qt ON qt.tag_id = t.id
    WHERE qt.question_id = ?
  `);
  for (const q of questions) {
    q.tags = (tagStmt.all(q.id) as any[]).map((r: any) => r.name);
  }

  if (format === "md") {
    const difficultyLabels = ["未分级", "基础", "中级", "高级"];
    let md = `# 试题库导出\n\n> 导出时间: ${new Date().toISOString().split("T")[0]}\n> 题目数量: ${questions.length}\n\n---\n\n`;

    for (const q of questions) {
      md += `## ${q.title}\n\n`;
      if (q.category_name) md += `**分类:** ${q.category_name}  \n`;
      if (q.tags.length) md += `**标签:** ${q.tags.join(", ")}  \n`;
      md += `**难度:** ${difficultyLabels[q.difficulty] || "未分级"}  \n\n`;
      md += `${q.content}\n\n---\n\n`;
    }

    return new Response(md, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="quiz-export-${Date.now()}.md"`,
      },
    });
  }

  // JSON format
  const data = {
    exported_at: new Date().toISOString(),
    count: questions.length,
    questions: questions.map((q: any) => ({
      id: q.id,
      title: q.title,
      content: q.content,
      category: q.category_name,
      tags: q.tags,
      difficulty: q.difficulty,
      created_at: q.created_at,
    })),
  };

  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="quiz-export-${Date.now()}.json"`,
    },
  });
});

export default app;
