# Repository Guidelines for AI Agents

- **Architecture Boundary**: `chilleast-mcp` is a stateless MCP + OAuth 2.1 gateway that delegates all campus business requests to `chilleast-server` (`api.chilleast.soilzhu.su`) via `src/api/client.ts`.
- **No New Direct Campus Scrapers**: Do **not** add new direct HUNAU HTTP scraping or login logic to `src/school/hunau/` or `src/auth/`. When modifying tools, prefer extracting shared pure types/helpers out of legacy files and removing unused scraper code.
- **Mandatory Verification**: Before finishing any change, always run `npm run typecheck` (`tsc --noEmit`), `npm run lint`, and `npm test`. Never rely on Vitest's esbuild transform alone to mask TypeScript errors.
- **No Secrets in Repo**: Never commit `.dev.vars` or real keys (`SESSION_KEY`, `ACCOUNT_PEPPER`, `TURNSTILE_SECRET`).
