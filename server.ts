import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import questionsRoutes from "./routes/questions.ts";
import categoriesRoutes from "./routes/categories.ts";
import ioRoutes from "./routes/io.ts";
import followupsRoutes from "./routes/followups.ts";
import relationsRoutes from "./routes/relations.ts";
import reposRoutes from "./routes/repos.ts";
import sandboxRoutes from "./routes/sandbox.ts";
import reviewRoutes from "./routes/review.ts";
import llmRoutes from "./routes/llm.ts";
import smartImportRoutes from "./routes/smart-import.ts";
import chatbotRoutes from "./routes/chatbot.ts";

const app = new Hono();

// Static files
app.use("/*", serveStatic({ root: "./public" }));

// API routes
app.route("/api/questions", questionsRoutes);
app.route("/api/categories", categoriesRoutes);
app.route("/api", ioRoutes);
app.route("/api/followups", followupsRoutes);
app.route("/api/relations", relationsRoutes);
app.route("/api/repos", reposRoutes);
app.route("/api/sandbox", sandboxRoutes);
app.route("/api/review", reviewRoutes);
app.route("/api/llm", llmRoutes);
app.route("/api/import", smartImportRoutes);
app.route("/api/chatbot", chatbotRoutes);

// Fallback to index.html for SPA
app.get("/", serveStatic({ path: "./public/index.html" }));

const port = 3456;
console.log(`Quiz Bank running at http://localhost:${port}`);

export default {
  port,
  fetch: app.fetch,
};
