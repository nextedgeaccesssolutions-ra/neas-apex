# NEAS Universal AI MCP Gateway

A single MCP service for ChatGPT, Codex, Claude Code and compatible clients. It separates **model routing** (OpenRouter or a reachable OmniRoute-compatible endpoint) from **tool access** (allowlisted GitHub operations).

## Safety defaults

- GitHub writes are **off** unless `MCP_ENABLE_GITHUB_WRITES=true`.
- Repositories must be explicitly listed in `GITHUB_ALLOWED_REPOS`.
- Models can be restricted with `AI_ALLOWED_MODELS`.
- Credentials are environment variables only; never commit `.env`.
- The gateway exposes no shell/terminal execution tool.
- MCP discovery is not authorization. Only this gateway's explicitly implemented tools are exposed.

## Run locally

Requires Node.js 22+.

```bash
cd services/neas-mcp-gateway
cp .env.example .env
# Set MCP_ACCESS_TOKEN, GITHUB_TOKEN and optionally OPENROUTER_API_KEY
npm install
npm run dev
```

Health check: `http://127.0.0.1:8787/health`  
MCP endpoint: `http://127.0.0.1:8787/mcp`

## Model routing

Set `AI_BASE_URL=https://openrouter.ai/api/v1` and `OPENROUTER_API_KEY` for OpenRouter. For OmniRoute, set `AI_BASE_URL` to the OmniRoute server's reachable OpenAI-compatible `/v1` endpoint and configure the provider credential expected by that gateway. A local-only address such as `127.0.0.1` is reachable only by clients/services on the same machine; a cloud deployment needs a secured reachable endpoint.

Use OpenRouter model IDs ending in `:free` where available, or set `AI_ALLOWED_MODELS` to an explicit allowlist. Free model availability, rate limits and quality are controlled by upstream providers and are not guaranteed.

## Client configuration

### Claude Code (local stdio is simplest)

This HTTP service is remote-capable. For local stdio integration, run a local MCP proxy/client that connects to `/mcp`, or use the remote HTTP transport supported by your installed Claude Code version. Example remote registration:

```bash
claude mcp add --transport http neas-gateway https://YOUR_HOST/mcp --header "Authorization: Bearer YOUR_MCP_ACCESS_TOKEN"
```

### Codex (local stdio)

Add this to `~/.codex/config.toml`:

```toml
[mcp_servers.neas-gateway]
command = "node"
args = ["/absolute/path/to/neas-apex/services/neas-mcp-gateway/dist/server.js", "--stdio"]
```

### Codex (remote HTTP)

Use the remote MCP server configuration supported by your installed Codex version and set the bearer token through its supported secret/environment mechanism. Do not commit tokens.

### ChatGPT

Deploy the service to a public HTTPS host, then add it as a remote MCP connector in a ChatGPT workspace/account that supports custom MCP connectors. Configure the bearer authorization header if the connector flow supports it. Availability and connector setup vary by ChatGPT plan/workspace; a local `127.0.0.1` endpoint is not reachable by ChatGPT cloud.

## Deployment

Dockerfile is included. Configure the environment variables in the hosting provider, deploy the container, then verify `/health` and connect an MCP client to `/mcp`.

## Initial GitHub allowlist

- `nextedgeaccesssolutions-ra/neas-apex`
- `nextedgeaccesssolutions-ra/NextEdge-Access-Solutions`

Start with `MCP_ENABLE_GITHUB_WRITES=false`. Enable only after the token's fine-grained permissions, repository allowlist and write behavior have been reviewed.
