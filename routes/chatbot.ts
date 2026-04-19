import { Hono } from "hono";
import { getDb } from "../db.ts";
import { getDefaultProvider, getProvider, chatCompletion } from "../services/llm.ts";

const app = new Hono();

const EXTRACT_PROMPT = `从以下文本中提取面试题，输出严格 JSON 格式，不要输出其他内容：
\`\`\`json
{"questions":[{"title":"简洁标题","content":"完整题目内容（保留markdown）","category":"技术栈如Python/Java/Redis/Vue","difficulty":1,"tags":["标签"]}]}
\`\`\`
difficulty: 1=基础, 2=中级, 3=高级。tags最多5个。如果没有面试题则输出{"questions":[]}`;

const SYSTEM_PROMPT = `你是一个专业的技术面试助手。你的职责：

1. **出题模式**：当用户说"出题"或指定技术栈时，生成高质量面试题
2. **答题模式**：当用户提交代码或回答时，给出专业点评和评分
3. **导入模式**：当用户发送面试题内容时，帮助解析并导入题库
4. **解答模式**：当用户问技术问题时，给出清晰的解答

回复规则：
- 使用中文
- 代码用 markdown 代码块
- 评分用 1-5 星

**重要：当你的回复中包含面试题（无论是你出的题、用户发的题、还是讨论中涉及的题目），都必须在回复末尾附加以下 JSON 块，用于支持一键导入题库：**

\`\`\`import_json
{"action":"import","questions":[{"title":"简洁的题目标题","content":"完整的题目内容（含答案要点，markdown格式）","category":"技术栈分类如Python/Java/Redis/Vue等","difficulty":1或2或3,"tags":["标签1","标签2"]}]}
\`\`\`

- difficulty: 1=基础, 2=中级, 3=高级
- 如果有多道题，questions 数组放多个
- 纯闲聊或纯代码审查（不涉及面试题）时不需要附加`;

// Chat endpoint
app.post("/chat", async (c) => {
  const { message, history, provider_id } = await c.req.json();

  if (!message) return c.json({ error: "message is required" }, 400);

  const provider = provider_id ? getProvider(provider_id) : getDefaultProvider();
  if (!provider) {
    return c.json({ error: "未配置 LLM，请先在设置页添加 AI 服务" }, 400);
  }

  // Build messages array
  const messages: { role: string; content: string }[] = [
    { role: "system", content: SYSTEM_PROMPT },
  ];

  // Add history (last 10 turns)
  if (history && Array.isArray(history)) {
    for (const h of history.slice(-10)) {
      messages.push({ role: h.role, content: h.content });
    }
  }

  messages.push({ role: "user", content: message });

  try {
    const reply = await chatCompletion(provider, messages, { maxTokens: 3000, temperature: 0.5 });

    // Check if AI included import_json block
    let importData = null;
    const importMatch = reply.match(/```import_json\s*([\s\S]*?)```/);
    if (importMatch) {
      try {
        importData = JSON.parse(importMatch[1].trim());
      } catch {}
    }

    // Auto-detect if reply contains interview questions (for frontend "import" button)
    const hasQuestion = !importData && (
      /##.*题|面试题|考察点|难度.*[⭐基础中级高级]|\*\*题目/.test(reply) ||
      /出.*题|面试题|导入|加入题库|添加题/.test(message)
    );

    // Clean reply (remove import_json block from display)
    const cleanReply = reply.replace(/```import_json[\s\S]*?```/g, "").trim();

    return c.json({
      reply: cleanReply,
      import_data: importData,
      has_question: hasQuestion,
      provider: provider.name,
      model: provider.model,
    });
  } catch (err: any) {
    return c.json({ error: "AI 调用失败: " + err.message }, 500);
  }
});

// Import from chatbot (when user confirms)
app.post("/import", async (c) => {
  const { questions } = await c.req.json();

  if (!questions || !questions.length) {
    return c.json({ error: "No questions to import" }, 400);
  }

  const db = getDb();
  const saved = [];

  for (const q of questions) {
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

    const result = db.prepare(
      "INSERT INTO questions (title, content, category_id, difficulty) VALUES (?, ?, ?, ?)"
    ).run(q.title, q.content, catId, q.difficulty || 0);
    const questionId = Number(result.lastInsertRowid);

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

  return c.json({ saved, count: saved.length });
});

export default app;
