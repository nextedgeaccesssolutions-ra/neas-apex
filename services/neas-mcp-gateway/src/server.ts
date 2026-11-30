import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const port = Number(process.env.PORT ?? 8787);
const baseUrl = (process.env.AI_BASE_URL ?? "https://openrouter.ai/api/v1").replace(/\/$/, "");
const allowedRepos = new Set((process.env.GITHUB_ALLOWED_REPOS ?? "").split(",").map(x => x.trim()).filter(Boolean));
const allowedModels = new Set((process.env.AI_ALLOWED_MODELS ?? "").split(",").map(x => x.trim()).filter(Boolean));
const writesEnabled = process.env.MCP_ENABLE_GITHUB_WRITES === "true";

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}
async function body(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return undefined;
  if (raw.length > 1_000_000) throw new Error("Request body too large");
  return JSON.parse(raw);
}
function auth(req: IncomingMessage) {
  const expected = process.env.MCP_ACCESS_TOKEN;
  const supplied = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  return Boolean(expected && supplied && supplied.length === expected.length &&
    Buffer.from(supplied).equals(Buffer.from(expected)));
}
function repoAllowed(repo: string) {
  if (!allowedRepos.has(repo)) throw new Error("Repository is not in GITHUB_ALLOWED_REPOS");
}
async function github(path: string, init: RequestInit = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not configured");
  const response = await fetch("https://api.github.com" + path, {
    ...init,
    headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(15000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("GitHub API " + response.status + ": " + JSON.stringify(data).slice(0, 500));
  return data;
}
async function openrouter(path: string, init: RequestInit = {}) {
  const token = process.env.OPENROUTER_API_KEY;
  if (!token) throw new Error("OPENROUTER_API_KEY is not configured");
  const response = await fetch(baseUrl + path, { ...init,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json",
      "HTTP-Referer": process.env.APP_URL ?? "https://nextedge-access-solutions.com",
      "X-Title": "NEAS Universal AI MCP Gateway", ...init.headers },
    signal: AbortSignal.timeout(45000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("AI provider " + response.status + ": " + JSON.stringify(data).slice(0, 500));
  return data;
}
function textResult(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}
function createMcpServer() {
  const server = new McpServer({ name: "neas-universal-ai-gateway", version: "0.1.0" });

  server.tool("gateway_status", "Show configured providers and safety controls; never returns secrets.", {}, async () =>
    textResult({ service: "NEAS Universal AI MCP Gateway", version: "0.1.0",
      aiProviderConfigured: Boolean(process.env.OPENROUTER_API_KEY), aiBaseUrl: baseUrl,
      githubConfigured: Boolean(process.env.GITHUB_TOKEN), allowedRepositories: [...allowedRepos],
      githubWritesEnabled: writesEnabled, allowedModels: [...allowedModels],
      note: "Discovery does not grant trust. GitHub writes are disabled by default." }));

  server.tool("ai_list_models", "Discover available models from the configured OpenRouter-compatible endpoint. Free models are labelled by provider with :free where offered.", {}, async () => {
    const result = await openrouter("/models");
    const models = Array.isArray((result as any).data) ? (result as any).data : [];
    return textResult(models.filter((m: any) => !allowedModels.size || allowedModels.has(m.id))
      .map((m: any) => ({ id: m.id, name: m.name, context_length: m.context_length,
        pricing: m.pricing, free: String(m.id).endsWith(":free") })));
  });

  server.tool("ai_chat", "Send a prompt through the configured OpenRouter/OmniRoute-compatible chat-completions API. Model must be allowlisted when AI_ALLOWED_MODELS is set.", {
    prompt: z.string().min(1).max(12000), model: z.string().optional(),
    system: z.string().max(3000).optional(), max_tokens: z.number().int().min(1).max(1200).optional()
  }, async ({ prompt, model, system, max_tokens }) => {
    const chosen = model ?? process.env.AI_DEFAULT_MODEL;
    if (!chosen) throw new Error("Set AI_DEFAULT_MODEL or pass a model ID");
    if (allowedModels.size && !allowedModels.has(chosen)) throw new Error("Model is not in AI_ALLOWED_MODELS");
    const result = await openrouter("/chat/completions", { method: "POST", body: JSON.stringify({
      model: chosen, messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: prompt }],
      max_tokens: Math.min(max_tokens ?? 800, Number(process.env.AI_MAX_OUTPUT_TOKENS ?? 1200))
    }) });
    return textResult({ model: (result as any).model ?? chosen, choices: (result as any).choices });
  });

  server.tool("github_get_file", "Read a file from an explicitly allowlisted NEAS GitHub repository.", {
    repo: z.string(), path: z.string(), ref: z.string().optional()
  }, async ({ repo, path, ref }) => {
    repoAllowed(repo);
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    const suffix = ref ? "?ref=" + encodeURIComponent(ref) : "";
    const result = await github("/repos/" + repo + "/contents/" + encoded + suffix) as any;
    if (Array.isArray(result)) throw new Error("Path is a directory; use a file path");
    const content = result.encoding === "base64" ? Buffer.from(result.content, "base64").toString("utf8") : result.content;
    return textResult({ name: result.name, path: result.path, sha: result.sha, html_url: result.html_url, content });
  });

  server.tool("github_list_branches", "List branches in an explicitly allowlisted NEAS GitHub repository.", {
    repo: z.string()
  }, async ({ repo }) => {
    repoAllowed(repo);
    return textResult(await github("/repos/" + repo + "/branches?per_page=100"));
  });

  server.tool("github_create_branch", "Create a branch from an existing ref in an allowlisted repository. Requires MCP_ENABLE_GITHUB_WRITES=true.", {
    repo: z.string(), branch: z.string().regex(/^[A-Za-z0-9._/-]{1,180}$/), from: z.string().default("main")
  }, async ({ repo, branch, from }) => {
    repoAllowed(repo);
    if (!writesEnabled) throw new Error("GitHub writes are disabled by administrator");
    const source = await github("/repos/" + repo + "/git/ref/heads/" + encodeURIComponent(from)) as any;
    const result = await github("/repos/" + repo + "/git/refs", { method: "POST",
      body: JSON.stringify({ ref: "refs/heads/" + branch, sha: source.object.sha }) });
    return textResult(result);
  });

  server.tool("github_put_file", "Create or update one file in an allowlisted repository. Requires MCP_ENABLE_GITHUB_WRITES=true and an explicit commit message.", {
    repo: z.string(), path: z.string().min(1), content: z.string().max(500000),
    message: z.string().min(5).max(200), branch: z.string()
  }, async ({ repo, path, content, message, branch }) => {
    repoAllowed(repo);
    if (!writesEnabled) throw new Error("GitHub writes are disabled by administrator");
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    let sha: string | undefined;
    try {
      const existing = await github("/repos/" + repo + "/contents/" + encoded + "?ref=" + encodeURIComponent(branch)) as any;
      sha = existing.sha;
    } catch (error) {
      if (!String(error).includes("404")) throw error;
    }
    const result = await github("/repos/" + repo + "/contents/" + encoded, { method: "PUT",
      body: JSON.stringify({ message, content: Buffer.from(content, "utf8").toString("base64"), branch, ...(sha ? { sha } : {}) }) });
    return textResult(result);
  });

  return server;
}

if (process.argv.includes("--stdio")) {
  const transport = new StdioServerTransport();
  await createMcpServer().connect(transport);
} else {
  const httpServer = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/health") return json(res, 200, { ok: true, service: "neas-universal-ai-mcp-gateway" });
    if (url.pathname !== "/mcp") return json(res, 404, { error: "Not found" });
    if (!auth(req)) return json(res, 401, { error: "Unauthorized" });
    if (!["POST", "GET", "DELETE"].includes(req.method ?? "")) return json(res, 405, { error: "Method not allowed" });
    try {
      const parsed = req.method === "POST" ? await body(req) : undefined;
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      const server = createMcpServer();
      await server.connect(transport);
      await transport.handleRequest(req, res, parsed);
    } catch (error) {
      if (!res.headersSent) json(res, 500, { error: error instanceof Error ? error.message : "Internal error" });
      else res.end();
    }
  });
  
  httpServer.listen(port, "0.0.0.0", () => {
    console.log("NEAS Universal AI MCP Gateway listening on " + port);
  });
  process.on("SIGINT", () => httpServer.close());
  process.on("SIGTERM", () => httpServer.close());
  
}
