# 🦸 Lemon Heroes — Character Social Network, Card Store & Asset Vault

> Standalone service & `@lemon/heroes-sdk` for managing canonical and community characters, storing collectible/era cards, uploading showcase assets & avatars via Lemon Media Hub, and running a character social network mirrored to Lemon Seasons.

**Repository:** `https://github.com/The-Lemon-Team/lemon-heroes.git`

## Ports (Projectarium Collision-Free)
- **Web UI (Angular 18):** `http://localhost:4250`
- **API (NestJS + Swagger):** `http://localhost:3050/api` (`http://localhost:3050/api/docs`)
- **MCP Server (Streamable HTTP):** `http://localhost:4350/mcp`
- **PostgreSQL 15:** `localhost:5445` (`lemon_heroes_db`)

## Packages & Modules
- `packages/heroes-sdk` (`@lemon/heroes-sdk`) — Shared TypeScript DTOs, HTTP client with cached fallback, skill matching helpers, and SVG avatar registry.
- `server/` — NestJS API (`heroes`, `showcase`, `cards`, `social`, `media`, `seasons`, `auth`, `profiles`, `mcp`).
- `web/` — Angular 18 Standalone app with `/feed`, `/heroes`, `/heroes/:idOrHandle`, `/cards`, and `/studio` (`@lemon/themes`).
- `prompts/image-generation/` — Versioned avatar & showcase generation prompts.
