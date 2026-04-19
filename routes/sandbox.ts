import { Hono } from "hono";
import { mkdtemp, rm, writeFile } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";

const app = new Hono();

const MAX_TIMEOUT = 10_000;
const MAX_OUTPUT = 64 * 1024;
const SANDBOX_SCRIPT = join(import.meta.dir, "../scripts/sandbox-exec.sh");

interface LangConfig {
  ext: string;
  filename?: string;
  compile?: (file: string, outDir: string) => string[];
  run: (file: string, outDir: string) => string[];
}

const LANGS: Record<string, LangConfig> = {
  python: { ext: "py", run: (f) => ["python3", f] },
  javascript: { ext: "js", run: (f) => ["node", f] },
  typescript: { ext: "ts", run: (f) => ["bun", "run", f] },
  c: {
    ext: "c",
    compile: (f, d) => ["gcc", "-o", join(d, "a.out"), f, "-lm"],
    run: (_f, d) => [join(d, "a.out")],
  },
  cpp: {
    ext: "cpp",
    compile: (f, d) => ["g++", "-o", join(d, "a.out"), f, "-lm", "-lstdc++"],
    run: (_f, d) => [join(d, "a.out")],
  },
  bash: { ext: "sh", run: (f) => ["bash", f] },
};

const ALIAS: Record<string, string> = {
  python3: "python", py: "python",
  js: "javascript", node: "javascript",
  ts: "typescript",
  "c++": "cpp",
  shell: "bash", sh: "bash",
};

function resolveLanguage(lang: string): string | null {
  const key = lang.toLowerCase().trim();
  return LANGS[key] ? key : ALIAS[key] || null;
}

// --- Simple mode: direct execution ---
async function execSimple(
  cmd: string[],
  opts: { cwd: string; stdin?: string; timeout: number }
): Promise<{ stdout: string; stderr: string; code: number; signal?: string }> {
  const proc = Bun.spawn(cmd, {
    cwd: opts.cwd,
    stdin: opts.stdin ? new Blob([opts.stdin]) : undefined,
    stdout: "pipe",
    stderr: "pipe",
  });
  const timer = setTimeout(() => proc.kill("SIGKILL"), opts.timeout);
  try {
    const [stdout, stderr] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ]);
    const code = await proc.exited;
    return {
      stdout: stdout.slice(0, MAX_OUTPUT),
      stderr: stderr.slice(0, MAX_OUTPUT),
      code,
      signal: proc.signalCode || undefined,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function runSimpleMode(langKey: string, code: string, stdin?: string) {
  const config = LANGS[langKey];
  const dir = await mkdtemp(join(tmpdir(), "sandbox-"));
  const filename = config.filename || `main.${config.ext}`;
  const filepath = join(dir, filename);

  try {
    await writeFile(filepath, code, "utf-8");
    let compileResult = null;

    if (config.compile) {
      compileResult = await execSimple(config.compile(filepath, dir), {
        cwd: dir, timeout: MAX_TIMEOUT,
      });
      if (compileResult.code !== 0) {
        return { language: langKey, mode: "simple", compile: compileResult, run: null };
      }
    }

    const runResult = await execSimple(config.run(filepath, dir), {
      cwd: dir, stdin, timeout: MAX_TIMEOUT,
    });

    return { language: langKey, mode: "simple", compile: compileResult, run: runResult };
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

// --- Secure mode: unshare + cgroup v2 ---
async function runSecureMode(
  langKey: string, code: string, stdin?: string,
  opts?: { timeout?: number; memoryMb?: number; maxPids?: number }
) {
  const config = LANGS[langKey];
  const dir = await mkdtemp(join(tmpdir(), "sandbox-"));
  const filename = config.filename || `main.${config.ext}`;
  const filepath = join(dir, filename);
  const stdinFile = join(dir, ".stdin");

  const timeout = opts?.timeout || 10;
  const memoryMb = opts?.memoryMb || 128;
  const maxPids = opts?.maxPids || 32;

  try {
    await writeFile(filepath, code, "utf-8");
    await writeFile(stdinFile, stdin || "", "utf-8");

    const proc = Bun.spawn(
      ["sudo", "bash", SANDBOX_SCRIPT, langKey, filepath, stdinFile,
       String(timeout), String(memoryMb), String(maxPids)],
      { stdout: "pipe", stderr: "pipe" }
    );

    const [stdout, stderr] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ]);
    await proc.exited;

    try {
      const result = JSON.parse(stdout.trim());
      return { language: langKey, mode: "secure", ...result };
    } catch {
      return {
        language: langKey, mode: "secure",
        error: "Failed to parse sandbox output",
        detail: stderr || stdout,
      };
    }
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

// --- API Routes ---

// Execute code
app.post("/run", async (c) => {
  const body = await c.req.json();
  const { code, language, stdin, mode: requestedMode, timeout, memory_mb, max_pids } = body;

  if (!code || !language) {
    return c.json({ error: "code and language are required" }, 400);
  }

  const langKey = resolveLanguage(language);
  if (!langKey) {
    return c.json({
      error: `Unsupported language: ${language}`,
      supported: [...Object.keys(LANGS), ...Object.keys(ALIAS)],
    }, 400);
  }

  const mode = requestedMode || "simple";

  try {
    if (mode === "secure") {
      const result = await runSecureMode(langKey, code, stdin, {
        timeout: Math.min(timeout || 10, 30),
        memoryMb: Math.min(memory_mb || 128, 512),
        maxPids: Math.min(max_pids || 32, 64),
      });
      return c.json(result);
    } else {
      const result = await runSimpleMode(langKey, code, stdin);
      return c.json(result);
    }
  } catch (err: any) {
    return c.json({ error: "Execution failed", detail: err.message }, 500);
  }
});

// List supported languages
app.get("/languages", (c) => {
  const result = Object.entries(LANGS).map(([key, config]) => {
    const aliases = Object.entries(ALIAS)
      .filter(([_, v]) => v === key)
      .map(([a]) => a);
    return { language: key, aliases, compiled: !!config.compile };
  });
  return c.json(result);
});

export default app;
