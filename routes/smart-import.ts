import { Hono } from "hono";
import { getDb } from "../db.ts";
import { getDefaultProvider, chatCompletion } from "../services/llm.ts";

const app = new Hono();

const PARSE_PROMPT = `你是一个面试题解析助手。请将用户发送的面试题内容解析为结构化 JSON。

要求：
1. 识别技术栈/分类（如 Python、Java、Spring、Redis、Vue、Docker、AI/大模型 等）
2. 提取题目标题（简洁概括）
3. 提取完整题目内容
4. 判断难度（1=基础, 2=中级, 3=高级）
5. 提取标签（关键技术词，最多5个）

如果内容包含多道题，拆分为数组。

**极其重要：content 字段中的换行必须用 \\n 表示，不要用真实换行符，确保 JSON 合法。双引号用 \\" 转义。反引号用 \\\` 转义。**

严格按以下 JSON 格式输出，不要输出其他内容：
{"questions":[{"title":"题目标题","content":"完整题目内容，换行用\\n","category":"技术栈分类","difficulty":1,"tags":["标签1"]}]}

直接输出纯 JSON，不要用 markdown 代码块包裹。`;

// Smart import: parse raw text into structured questions via LLM
app.post("/smart", async (c) => {
  const { text, auto_save } = await c.req.json();

  if (!text || !text.trim()) {
    return c.json({ error: "text is required" }, 400);
  }

  const provider = getDefaultProvider();
  if (!provider) {
    return c.json({ error: "未配置 LLM，请先在设置中添加 AI 服务" }, 400);
  }

  try {
    const reply = await chatCompletion(provider, [
      { role: "system", content: PARSE_PROMPT },
      { role: "user", content: text },
    ], { maxTokens: 4000, temperature: 0.1 });

    // Extract JSON from reply
    let jsonStr = reply;
    const jsonMatch = reply.match(/```json\s*([\s\S]*?)```/);
    if (jsonMatch) jsonStr = jsonMatch[1];
    else {
      const start = reply.indexOf("{");
      const end = reply.lastIndexOf("}");
      if (start >= 0 && end > start) jsonStr = reply.slice(start, end + 1);
    }

    // Robust JSON repair: fix unescaped newlines inside string values
    jsonStr = jsonStr.trim();
    // Replace real newlines inside JSON strings with \n
    // Strategy: process char by char, track if inside a string
    let fixed = '';
    let inStr = false;
    let escaped = false;
    for (let i = 0; i < jsonStr.length; i++) {
      const ch = jsonStr[i];
      if (escaped) { fixed += ch; escaped = false; continue; }
      if (ch === '\\') { fixed += ch; escaped = true; continue; }
      if (ch === '"') { fixed += ch; inStr = !inStr; continue; }
      if (inStr && ch === '\n') { fixed += '\\n'; continue; }
      if (inStr && ch === '\r') { continue; }
      if (inStr && ch === '\t') { fixed += '\\t'; continue; }
      fixed += ch;
    }
    // Fix trailing commas
    fixed = fixed.replace(/,\s*([\]\}])/g, '$1');

    const parsed = JSON.parse(fixed);
    const questions = parsed.questions || [parsed];

    if (auto_save) {
      const db = getDb();
      const saved = [];

      for (const q of questions) {
        // Find or create category
        let catId: number | null = null;
        if (q.category) {
          const existing = db.prepare("SELECT id FROM categories WHERE name = ?").get(q.category) as any;
          if (existing) {
            catId = existing.id;
          } else {
            const result = db.prepare("INSERT INTO categories (name) VALUES (?)").run(q.category);
            catId = Number(result.lastInsertRowid);
          }
        }

        // Insert question
        const result = db.prepare(
          "INSERT INTO questions (title, content, category_id, difficulty) VALUES (?, ?, ?, ?)"
        ).run(q.title, q.content, catId, q.difficulty || 0);
        const questionId = Number(result.lastInsertRowid);

        // Insert tags
        if (q.tags && q.tags.length) {
          const tagInsert = db.prepare("INSERT OR IGNORE INTO tags (name) VALUES (?)");
          const tagLink = db.prepare(
            "INSERT OR IGNORE INTO question_tags (question_id, tag_id) VALUES (?, (SELECT id FROM tags WHERE name = ?))"
          );
          for (const tag of q.tags) {
            tagInsert.run(tag);
            tagLink.run(questionId, tag);
          }
        }

        saved.push({ id: questionId, title: q.title, category: q.category });
      }

      return c.json({ parsed: questions, saved, auto_saved: true });
    }

    return c.json({ parsed: questions, auto_saved: false });
  } catch (err: any) {
    return c.json({ error: "解析失败: " + err.message }, 500);
  }
});

export default app;
