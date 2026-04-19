// Markdown parser: extract questions from markdown files

interface ParsedQuestion {
  title: string;
  content: string;
  tags: string[];
  suggestedCategory: string | null;
}

// Known keyword → category mapping
const KEYWORD_CATEGORY_MAP: Record<string, string> = {
  redis: "Redis", kafka: "Kafka", nacos: "Nacos",
  java: "Java", spring: "Spring", springboot: "Spring",
  mysql: "数据库", postgresql: "数据库", oracle: "数据库", sql: "数据库",
  python: "Python", django: "Python", flask: "Python", fastapi: "Python",
  pandas: "Python", asyncio: "Python", "装饰器": "Python", gil: "Python",
  php: "PHP", laravel: "PHP", composer: "PHP", "php-fpm": "PHP",
  "小程序": "小程序", wxml: "小程序", wxss: "小程序", "setdata": "小程序",
  "uni-app": "小程序", taro: "小程序", rpx: "小程序", miniprogram: "小程序",
  vue: "Vue", pinia: "Vue", vuex: "Vue",
  docker: "Docker", dockerfile: "Docker", "docker-compose": "Docker", k8s: "Docker",
  "大宽表": "大宽表", "宽表": "大宽表",
  "数据标准": "数据标准", "数据治理": "数据标准",
  "微服务": "微服务", "服务网关": "微服务", gateway: "微服务",
  "运维": "运维监控", "监控": "运维监控", "日志": "运维监控",
  llm: "AI/大模型", "大模型": "AI/大模型", "模型训练": "AI/大模型",
  rlhf: "AI/大模型", sft: "AI/大模型", lora: "AI/大模型",
  docker: "系统设计", k8s: "系统设计", kubernetes: "系统设计",
};

// Extract tech keywords from content for auto-tagging
const TAG_KEYWORDS = [
  "redis", "kafka", "nacos", "zookeeper", "elasticsearch", "es",
  "mysql", "postgresql", "oracle", "mongodb", "sqlite",
  "java", "spring", "springboot", "mybatis", "jvm", "jdk",
  "docker", "k8s", "kubernetes", "nginx", "tomcat",
  "mq", "rabbitmq", "rocketmq", "activemq",
  "微服务", "分布式", "高可用", "高并发", "缓存",
  "大宽表", "数据标准", "数据治理", "数据质量",
  "agent", "llm", "ai", "向量", "embedding",
  "clickhouse", "hbase", "flink", "spark",
  "raft", "paxos", "cap", "base",
  "rest", "grpc", "graphql", "websocket",
  "cicd", "devops", "监控", "日志", "告警",
  "eBPF", "otel", "opentelemetry", "prometheus", "grafana",
];

function extractTags(text: string): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  for (const kw of TAG_KEYWORDS) {
    if (lower.includes(kw.toLowerCase())) {
      found.add(kw.toLowerCase());
    }
  }
  return [...found];
}

// Priority category map — checked against title/filename FIRST
const TITLE_CATEGORY_MAP: Record<string, string> = {
  python: "Python", django: "Python", flask: "Python", fastapi: "Python",
  php: "PHP", laravel: "PHP",
  "小程序": "小程序", "miniprogram": "小程序", "uni-app": "小程序", wxml: "小程序",
  vue: "Vue",
  docker: "Docker",
  "数据标注": "AI/大模型", "模型训练": "AI/大模型", llm: "AI/大模型", rlhf: "AI/大模型",
};

function suggestCategory(text: string, title?: string): string | null {
  // 1. Check title/filename first (most specific)
  if (title) {
    const lowerTitle = title.toLowerCase();
    for (const [keyword, category] of Object.entries(TITLE_CATEGORY_MAP)) {
      if (lowerTitle.includes(keyword)) return category;
    }
  }
  // 2. Fall back to content-based matching
  const lower = text.toLowerCase();
  for (const [keyword, category] of Object.entries(KEYWORD_CATEGORY_MAP)) {
    if (lower.includes(keyword)) return category;
  }
  return null;
}

/** Parse as a single whole-document question */
export function parseWhole(content: string, filename: string): ParsedQuestion {
  const lines = content.split("\n");
  let title = filename.replace(/\.md$/i, "");

  // Extract H1 as title
  for (const line of lines) {
    const m = line.match(/^#\s+(.+)/);
    if (m) {
      title = m[1].trim();
      break;
    }
  }

  // Remove leading H1 + blank lines from content body
  let body = content;
  const h1Match = content.match(/^#\s+.+\n*/);
  if (h1Match) {
    body = content.slice(h1Match[0].length).trim();
  }

  return {
    title,
    content: body,
    tags: extractTags(content),
    suggestedCategory: suggestCategory(content, title || filename),
  };
}

/** Parse by splitting on H2 sections */
export function parseSections(content: string, filename: string): ParsedQuestion[] {
  const lines = content.split("\n");
  const results: ParsedQuestion[] = [];

  // Extract H1 and preamble (content before first H2)
  let docTitle = filename.replace(/\.md$/i, "");
  let preamble = "";
  let firstH2Index = -1;

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].match(/^#\s+(.+)/)) {
      docTitle = lines[i].replace(/^#\s+/, "").trim();
      continue;
    }
    if (lines[i].match(/^##\s+/)) {
      firstH2Index = i;
      break;
    }
  }

  if (firstH2Index === -1) {
    // No H2 sections found, treat as whole document
    return [parseWhole(content, filename)];
  }

  // Collect preamble (between H1 and first H2), skip blockquotes and ---
  const preambleLines = lines.slice(0, firstH2Index).filter(
    (l) => !l.match(/^#\s+/) && !l.match(/^>\s/) && l.trim() !== "---"
  );
  preamble = preambleLines.join("\n").trim();

  // Split on H2 boundaries
  let currentTitle = "";
  let currentLines: string[] = [];
  let inFencedBlock = false;

  for (let i = firstH2Index; i < lines.length; i++) {
    const line = lines[i];

    // Track fenced code blocks to avoid splitting inside them
    if (line.match(/^```/)) {
      inFencedBlock = !inFencedBlock;
    }

    if (!inFencedBlock && line.match(/^##\s+/) && currentTitle) {
      // Save previous section
      const sectionContent = currentLines.join("\n").trim();
      const fullContent = preamble
        ? `> 来源：${docTitle}\n\n${sectionContent}`
        : sectionContent;

      results.push({
        title: `${docTitle} - ${currentTitle}`,
        content: fullContent,
        tags: extractTags(sectionContent),
        suggestedCategory: suggestCategory(sectionContent, `${docTitle} - ${currentTitle}`),
      });
      currentLines = [];
    }

    if (!inFencedBlock && line.match(/^##\s+/)) {
      currentTitle = line.replace(/^##\s+/, "").trim();
      // Remove numbering like "一、" "3.1" etc.
      currentTitle = currentTitle.replace(/^[一二三四五六七八九十\d]+[、.．]\s*/, "");
    } else {
      currentLines.push(line);
    }
  }

  // Last section
  if (currentTitle && currentLines.length > 0) {
    const sectionContent = currentLines.join("\n").trim();
    const fullContent = preamble
      ? `> 来源：${docTitle}\n\n${sectionContent}`
      : sectionContent;

    results.push({
      title: `${docTitle} - ${currentTitle}`,
      content: fullContent,
      tags: extractTags(sectionContent),
      suggestedCategory: suggestCategory(sectionContent, `${docTitle} - ${currentTitle}`),
    });
  }

  return results;
}
