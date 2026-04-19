import { getDb } from "../db.ts";

interface SearchParams {
  q?: string;
  category_id?: number;
  tag?: string;
  page?: number;
  limit?: number;
}

interface SearchResult {
  questions: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function searchQuestions(params: SearchParams): SearchResult {
  const db = getDb();
  const page = params.page || 1;
  const limit = Math.min(params.limit || 20, 100);
  const offset = (page - 1) * limit;

  let whereClause: string[] = [];
  let joinClause = "";
  let bindValues: any[] = [];
  let fromTable = "questions q";

  // Full-text search
  if (params.q && params.q.trim()) {
    const searchTerm = params.q.trim();
    // For FTS5, use LIKE as fallback for Chinese compatibility
    // FTS5 simple tokenizer may not handle all CJK well
    whereClause.push("(q.title LIKE ? OR q.content LIKE ?)");
    bindValues.push(`%${searchTerm}%`, `%${searchTerm}%`);
  }

  // Category filter
  if (params.category_id) {
    whereClause.push("q.category_id = ?");
    bindValues.push(params.category_id);
  }

  // Tag filter
  if (params.tag) {
    joinClause = `
      JOIN question_tags qt ON qt.question_id = q.id
      JOIN tags t ON t.id = qt.tag_id
    `;
    whereClause.push("t.name = ?");
    bindValues.push(params.tag);
  }

  const where = whereClause.length > 0 ? "WHERE " + whereClause.join(" AND ") : "";

  // Count total
  const countSql = `SELECT COUNT(DISTINCT q.id) as total FROM ${fromTable} ${joinClause} ${where}`;
  const { total } = db.prepare(countSql).get(...bindValues) as any;

  // Fetch page
  const dataSql = `
    SELECT DISTINCT q.id, q.title, q.content, q.category_id, q.difficulty,
           q.source_file, q.source_section, q.created_at, q.updated_at,
           c.name as category_name
    FROM ${fromTable}
    ${joinClause}
    LEFT JOIN categories c ON c.id = q.category_id
    ${where}
    ORDER BY q.updated_at DESC
    LIMIT ? OFFSET ?
  `;
  const questions = db.prepare(dataSql).all(...bindValues, limit, offset) as any[];

  // Attach tags to each question
  const tagStmt = db.prepare(`
    SELECT t.name FROM tags t
    JOIN question_tags qt ON qt.tag_id = t.id
    WHERE qt.question_id = ?
  `);
  for (const q of questions) {
    q.tags = (tagStmt.all(q.id) as any[]).map((r) => r.name);
    // Truncate content for list view
    q.preview = q.content.substring(0, 200);
  }

  return {
    questions,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
