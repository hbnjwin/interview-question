import { Hono } from "hono";
import { getDb } from "../db.ts";

const app = new Hono();

// AI endpoint config - reads from env, fallback to local analysis
import { getDefaultProvider, chatCompletion } from "../services/llm.ts";

// --- Rule-based static analysis (always available, no AI needed) ---
interface Issue {
  type: "error" | "warning" | "info" | "suggestion";
  line?: number;
  message: string;
}

function staticAnalysis(code: string, language: string): Issue[] {
  const issues: Issue[] = [];
  const lines = code.split("\n");

  // Common patterns across languages
  lines.forEach((line, i) => {
    const ln = i + 1;
    const trimmed = line.trim();

    // Overly long lines
    if (line.length > 120) {
      issues.push({ type: "warning", line: ln, message: `行过长 (${line.length} 字符)，建议不超过 120 字符` });
    }

    // TODO/FIXME/HACK comments
    if (/\b(TODO|FIXME|HACK|XXX)\b/i.test(trimmed)) {
      issues.push({ type: "info", line: ln, message: "发现待处理标记" });
    }
  });

  // Language-specific checks
  if (language === "python" || language === "python3") {
    pythonChecks(lines, issues);
  } else if (language === "javascript" || language === "typescript") {
    jsChecks(lines, issues);
  } else if (language === "java") {
    javaChecks(lines, issues);
  } else if (language === "c" || language === "cpp") {
    cChecks(lines, issues);
  }

  // General code quality
  if (lines.length > 100) {
    issues.push({ type: "suggestion", message: "代码超过 100 行，考虑拆分为更小的函数" });
  }

  if (!code.includes("//") && !code.includes("#") && !code.includes("/*") && lines.length > 20) {
    issues.push({ type: "suggestion", message: "代码缺少注释，建议添加关键逻辑说明" });
  }

  return issues;
}

function pythonChecks(lines: string[], issues: Issue[]) {
  lines.forEach((line, i) => {
    const ln = i + 1;
    const trimmed = line.trim();

    // Bare except
    if (/except\s*:/.test(trimmed)) {
      issues.push({ type: "warning", line: ln, message: "避免使用裸 except，应指定异常类型" });
    }
    // Mutable default argument
    if (/def\s+\w+\(.*=\s*(\[\]|\{\}|set\(\))/.test(trimmed)) {
      issues.push({ type: "error", line: ln, message: "可变默认参数！列表/字典/集合作为默认值会在调用间共享" });
    }
    // Global variable
    if (/^\s*global\s+/.test(line)) {
      issues.push({ type: "warning", line: ln, message: "使用 global 变量，考虑用参数传递或类封装" });
    }
    // eval/exec
    if (/\b(eval|exec)\s*\(/.test(trimmed)) {
      issues.push({ type: "error", line: ln, message: "使用 eval/exec 存在安全风险" });
    }
    // Star import
    if (/from\s+\S+\s+import\s+\*/.test(trimmed)) {
      issues.push({ type: "warning", line: ln, message: "避免 import *，应明确导入所需名称" });
    }
    // print debugging
    if (/^\s*print\s*\(/.test(line) && lines.length > 10) {
      issues.push({ type: "info", line: ln, message: "print 调试语句，提交前记得清理" });
    }
  });
}

function jsChecks(lines: string[], issues: Issue[]) {
  lines.forEach((line, i) => {
    const ln = i + 1;
    const trimmed = line.trim();

    // var usage
    if (/\bvar\s+/.test(trimmed)) {
      issues.push({ type: "warning", line: ln, message: "使用 var 声明，建议用 let 或 const" });
    }
    // == instead of ===
    if (/[^=!]==[^=]/.test(trimmed) && !trimmed.startsWith("//")) {
      issues.push({ type: "warning", line: ln, message: "使用 == 比较，建议用 === 严格相等" });
    }
    // console.log
    if (/console\.(log|debug|info)\s*\(/.test(trimmed) && lines.length > 10) {
      issues.push({ type: "info", line: ln, message: "console 调试语句" });
    }
    // eval
    if (/\beval\s*\(/.test(trimmed)) {
      issues.push({ type: "error", line: ln, message: "使用 eval 存在安全风险" });
    }
    // Callback hell indicator
    if ((trimmed.match(/\(/g) || []).length > 4) {
      issues.push({ type: "suggestion", line: ln, message: "嵌套层级较深，考虑使用 async/await 或提取函数" });
    }
  });
}

function javaChecks(lines: string[], issues: Issue[]) {
  lines.forEach((line, i) => {
    const ln = i + 1;
    const trimmed = line.trim();

    // Catching generic Exception
    if (/catch\s*\(\s*Exception\s/.test(trimmed)) {
      issues.push({ type: "warning", line: ln, message: "捕获通用 Exception，应捕获具体异常类型" });
    }
    // System.out.println
    if (/System\.out\.print/.test(trimmed)) {
      issues.push({ type: "info", line: ln, message: "使用 System.out 输出，生产代码应使用日志框架" });
    }
    // String concatenation in loop
    if (/"\s*\+\s*\w/.test(trimmed)) {
      issues.push({ type: "suggestion", line: ln, message: "字符串拼接，循环中建议使用 StringBuilder" });
    }
  });
}

function cChecks(lines: string[], issues: Issue[]) {
  lines.forEach((line, i) => {
    const ln = i + 1;
    const trimmed = line.trim();

    // gets() - buffer overflow
    if (/\bgets\s*\(/.test(trimmed)) {
      issues.push({ type: "error", line: ln, message: "gets() 存在缓冲区溢出风险，使用 fgets() 替代" });
    }
    // malloc without null check
    if (/malloc\s*\(/.test(trimmed) && !lines.slice(i, i + 3).some(l => /if\s*\(.*==\s*NULL/.test(l) || /if\s*\(!/.test(l))) {
      issues.push({ type: "warning", line: ln, message: "malloc 后未检查返回值是否为 NULL" });
    }
    // printf format string from variable
    if (/printf\s*\(\s*\w+\s*\)/.test(trimmed)) {
      issues.push({ type: "error", line: ln, message: "printf 格式化字符串漏洞，不要直接传入变量" });
    }
    // strcpy
    if (/\bstrcpy\s*\(/.test(trimmed)) {
      issues.push({ type: "warning", line: ln, message: "strcpy 不检查缓冲区大小，建议使用 strncpy" });
    }
  });
}

// --- Interview scoring ---
function interviewScore(code: string, language: string, questionTitle: string): {
  score: number;
  breakdown: Record<string, number>;
  feedback: string[];
} {
  const issues = staticAnalysis(code, language);
  const lines = code.split("\n").filter(l => l.trim());
  const feedback: string[] = [];

  // Scoring dimensions (each 0-25, total 100)
  let correctness = 25;
  let codeQuality = 25;
  let efficiency = 25;
  let completeness = 25;

  // Deduct for errors
  const errors = issues.filter(i => i.type === "error");
  const warnings = issues.filter(i => i.type === "warning");

  correctness -= errors.length * 8;
  codeQuality -= warnings.length * 3;

  // Code length heuristic
  if (lines.length < 3) {
    completeness -= 15;
    feedback.push("代码过短，可能缺少完整实现");
  }

  // Has comments
  const hasComments = code.includes("//") || code.includes("#") || code.includes("/*");
  if (!hasComments && lines.length > 5) {
    codeQuality -= 5;
    feedback.push("建议添加注释说明思路");
  }

  // Has error handling
  const hasErrorHandling = /try|catch|except|if.*err|if.*null|if.*nil/i.test(code);
  if (!hasErrorHandling && lines.length > 10) {
    completeness -= 5;
    feedback.push("缺少错误处理逻辑");
  }

  // Edge case handling
  const hasEdgeCases = /if.*==\s*0|if.*empty|if.*null|if.*none|if.*len.*==\s*0|boundary|edge/i.test(code);
  if (!hasEdgeCases && lines.length > 10) {
    completeness -= 5;
    feedback.push("考虑添加边界条件处理");
  }

  // Clamp scores
  const clamp = (n: number) => Math.max(0, Math.min(25, n));
  const breakdown = {
    correctness: clamp(correctness),
    codeQuality: clamp(codeQuality),
    efficiency: clamp(efficiency),
    completeness: clamp(completeness),
  };

  const score = Object.values(breakdown).reduce((a, b) => a + b, 0);

  if (errors.length > 0) feedback.unshift(`发现 ${errors.length} 个严重问题需要修复`);
  if (warnings.length > 0) feedback.push(`有 ${warnings.length} 个代码质量警告`);
  if (score >= 90) feedback.push("代码质量优秀！");
  else if (score >= 70) feedback.push("整体不错，有一些可以改进的地方");
  else if (score >= 50) feedback.push("基本实现了功能，但需要较多改进");
  else feedback.push("需要重新审视实现方案");

  return { score, breakdown, feedback };
}

// --- AI-powered review (when configured) ---
async function aiReview(code: string, language: string, questionTitle: string, questionContent: string): Promise<string | null> {
  const provider = getDefaultProvider();
  if (!provider) return null;

  const prompt = `你是一位资深技术面试官。请审查以下面试题的代码答案。

## 面试题
${questionTitle}

## 题目内容
${questionContent.slice(0, 2000)}

## 候选人代码 (${language})
\`\`\`${language}
${code}
\`\`\`

请从以下维度给出审查意见（中文回复）：
1. **正确性**：代码是否正确解决了问题？有无逻辑错误？
2. **代码质量**：命名规范、代码结构、可读性如何？
3. **性能**：时间/空间复杂度是否合理？有无优化空间？
4. **完整性**：是否处理了边界条件？错误处理是否完善？
5. **面试建议**：如果你是面试官，会追问什么问题？

最后给出 0-100 的综合评分和一句话总结。`;

  try {
    return await chatCompletion(provider, [{ role: "user", content: prompt }], { maxTokens: 2000, temperature: 0.3 });
  } catch {
    return null;
  }
}

// --- API Routes ---

// Review code for a question
app.post("/question/:id", async (c) => {
  const questionId = parseInt(c.req.param("id"));
  const { code, language } = await c.req.json();

  if (!code || !language) {
    return c.json({ error: "code and language are required" }, 400);
  }

  const db = getDb();
  const question = db.prepare("SELECT title, content FROM questions WHERE id = ?").get(questionId) as any;
  if (!question) {
    return c.json({ error: "Question not found" }, 404);
  }

  // Static analysis (always available)
  const issues = staticAnalysis(code, language);
  const scoring = interviewScore(code, language, question.title);

  // AI review (if configured)
  const aiResult = await aiReview(code, language, question.title, question.content);

  return c.json({
    question: { id: questionId, title: question.title },
    language,
    static_analysis: {
      issues,
      summary: {
        errors: issues.filter(i => i.type === "error").length,
        warnings: issues.filter(i => i.type === "warning").length,
        suggestions: issues.filter(i => i.type === "suggestion").length,
        info: issues.filter(i => i.type === "info").length,
      },
    },
    interview_score: scoring,
    ai_review: aiResult,
    ai_available: !!getDefaultProvider(),
  });
});

// Quick review (no question context)
app.post("/code", async (c) => {
  const { code, language } = await c.req.json();

  if (!code || !language) {
    return c.json({ error: "code and language are required" }, 400);
  }

  const issues = staticAnalysis(code, language);
  const scoring = interviewScore(code, language, "");

  return c.json({
    language,
    static_analysis: {
      issues,
      summary: {
        errors: issues.filter(i => i.type === "error").length,
        warnings: issues.filter(i => i.type === "warning").length,
        suggestions: issues.filter(i => i.type === "suggestion").length,
        info: issues.filter(i => i.type === "info").length,
      },
    },
    interview_score: scoring,
    ai_review: null,
    ai_available: false,
  });
});

export default app;
