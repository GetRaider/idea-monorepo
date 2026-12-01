# Todex (TDX)

Unified AI context for Tasks, Calendar, and Docs. Successor to Take & Do. **v0:** local Docker (Postgres only), Google auth, empty `/overview`, live **Tasks list**. Calendar / Docs / GCal / guests / mentions / labels / Redis / Kanban / AI later.

| Field   | Value                                                    |
| ------- | -------------------------------------------------------- |
| Status  | Draft                                                    |
| Scope   | **TDX** (register in commitlint/branchlint when wiring)  |
| Apps    | `apps/todex-api`, `apps/todex-web` (+ `@repo/api/todex`) |
| Created | 2026-08-31                                               |

**Diagram:** [todex-architecture-v1.excalidraw](./todex-architecture-v1.excalidraw)

| Doc                                                              | Contents                                                                                           |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [prd.md](./prd.md)                                               | v0 slice, goals, build order                                                                       |
| [architecture.md](./architecture.md)                             | Split, Zod `@repo/api/todex`, Docker Postgres, deferred Redis/guests/GCal/AI                       |
| [impl-plan-v0.md](./impl-plan-v0.md)                             | Phased implementation plan + acceptance checklist                                                  |
| [data-model.md](./data-model.md)                                 | Rules, shape and entity list, rewritten against the live schema                                                       |
| [data-model-audit.md](./data-model-audit.md)                     | Audit of the live schema and wire contracts; what to change before freezing                        |
| [schema-reference.md](./schema-reference.md)                     | Every table and column, one field per line                                                         |
| [flows.md](./flows.md)                                           | Auth + Tasks CRUD now; rest later                                                                  |
| [ai-agent.md](./ai-agent.md)                                     | AI agent: conversations, jobs, runs, tool handlers. Task pack first. Draft.                        |
| [space-projects-epics.md](./space-projects-epics.md)             | Rename Board→Space and Area→Section; add Projects and Epics. Draft.                                |
| [planning-knowledge-goals.md](./planning-knowledge-goals.md)     | Planning / Knowledge labels, Goals under Planning, Knowledge templates placeholder. Draft.         |
| [mcp-server-mvp.md](./mcp-server-mvp.md)                         | Inbound MCP server: OAuth + PAT, knowledge and task tools, task context, execution results. Draft. |
| [calendar-planned-vs-actual.md](./calendar-planned-vs-actual.md) | Calendar Planned / Actual / Both, Space colors, execution slices on the timeline. Draft.           |
