import { getDb } from "../db.ts";

export interface LlmProvider {
  id: string;
  name: string;
  type: "openai_compat" | "azure_openai" | "anthropic";
  base_url: string;
  api_key: string;
  model: string;
  azure_deployment?: string;
  azure_api_version?: string;
  is_default: boolean;
}

// Init LLM config table
export function initLlmTable() {
  const db = getDb();
  db.run(`CREATE TABLE IF NOT EXISTS llm_providers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'openai_compat',
    base_url TEXT NOT NULL,
    api_key TEXT NOT NULL,
    model TEXT NOT NULL,
    azure_deployment TEXT DEFAULT '',
    azure_api_version TEXT DEFAULT '2025-04-01-preview',
    is_default INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )`);
}

export function getProviders(): LlmProvider[] {
  const db = getDb();
  return db.prepare("SELECT * FROM llm_providers ORDER BY is_default DESC, name").all() as LlmProvider[];
}

export function getDefaultProvider(): LlmProvider | null {
  const db = getDb();
  return (db.prepare("SELECT * FROM llm_providers WHERE is_default = 1 LIMIT 1").get()
    || db.prepare("SELECT * FROM llm_providers LIMIT 1").get()
    || null) as LlmProvider | null;
}

export function getProvider(id: string): LlmProvider | null {
  const db = getDb();
  return db.prepare("SELECT * FROM llm_providers WHERE id = ?").get(id) as LlmProvider | null;
}

export function saveProvider(p: LlmProvider) {
  const db = getDb();
  if (p.is_default) {
    db.run("UPDATE llm_providers SET is_default = 0");
  }
  db.run(`INSERT OR REPLACE INTO llm_providers (id, name, type, base_url, api_key, model, azure_deployment, azure_api_version, is_default)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [p.id, p.name, p.type, p.base_url, p.api_key, p.model, p.azure_deployment || "", p.azure_api_version || "2025-04-01-preview", p.is_default ? 1 : 0]
  );
}

export function deleteProvider(id: string) {
  const db = getDb();
  db.run("DELETE FROM llm_providers WHERE id = ?", [id]);
}

// Unified chat completion call
export async function chatCompletion(
  provider: LlmProvider,
  messages: { role: string; content: string }[],
  opts?: { maxTokens?: number; temperature?: number }
): Promise<string> {
  const maxTokens = opts?.maxTokens || 2000;
  const temperature = opts?.temperature ?? 0.3;

  if (provider.type === "azure_openai") {
    const endpoint = provider.base_url.replace(/\/+$/, "");
    const apiVersion = provider.azure_api_version || "2025-04-01-preview";
    const deployment = provider.azure_deployment || provider.model;
    const url = `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=${apiVersion}`;

    const resp = await fetch(url, {
      method: "POST",
      headers: { "api-key": provider.api_key, "Content-Type": "application/json" },
      body: JSON.stringify({ messages, max_completion_tokens: maxTokens, temperature }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Azure OpenAI error ${resp.status}: ${text}`);
    }
    const data = await resp.json() as any;
    return data.choices[0].message.content;
  }

  if (provider.type === "anthropic") {
    const url = `${provider.base_url.replace(/\/+$/, "")}/v1/messages`;
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "x-api-key": provider.api_key,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: provider.model, messages, max_tokens: maxTokens, temperature }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Anthropic error ${resp.status}: ${text}`);
    }
    const data = await resp.json() as any;
    return data.content[0].text;
  }

  // openai_compat (default)
  const url = `${provider.base_url.replace(/\/+$/, "")}/v1/chat/completions`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${provider.api_key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: provider.model, messages, max_tokens: maxTokens, temperature }),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`OpenAI compat error ${resp.status}: ${text}`);
  }
  const data = await resp.json() as any;
  return data.choices[0].message.content;
}
