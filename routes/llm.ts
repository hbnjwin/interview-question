import { Hono } from "hono";
import { getProviders, getProvider, saveProvider, deleteProvider, chatCompletion, type LlmProvider } from "../services/llm.ts";

const app = new Hono();

// List all providers
app.get("/", (c) => {
  const providers = getProviders();
  // Mask API keys in response
  return c.json(providers.map(p => ({ ...p, api_key: p.api_key ? "sk-***" + p.api_key.slice(-4) : "" })));
});

// Get single provider (with full key for editing)
app.get("/:id", (c) => {
  const p = getProvider(c.req.param("id"));
  if (!p) return c.json({ error: "Not found" }, 404);
  return c.json(p);
});

// Create/update provider
app.post("/", async (c) => {
  const body = await c.req.json();
  const p: LlmProvider = {
    id: body.id || `llm-${Date.now()}`,
    name: body.name,
    type: body.type || "openai_compat",
    base_url: body.base_url,
    api_key: body.api_key,
    model: body.model,
    azure_deployment: body.azure_deployment || "",
    azure_api_version: body.azure_api_version || "2025-04-01-preview",
    is_default: !!body.is_default,
  };
  saveProvider(p);
  return c.json({ id: p.id, ok: true });
});

// Delete provider
app.delete("/:id", (c) => {
  deleteProvider(c.req.param("id"));
  return c.json({ ok: true });
});

// Test connection
app.post("/:id/test", async (c) => {
  const p = getProvider(c.req.param("id"));
  if (!p) return c.json({ error: "Not found" }, 404);

  try {
    const reply = await chatCompletion(p, [{ role: "user", content: '请只回复"连接成功"四个字' }], { maxTokens: 20, temperature: 1 });
    return c.json({ ok: true, reply });
  } catch (err: any) {
    return c.json({ ok: false, error: err.message });
  }
});

export default app;
