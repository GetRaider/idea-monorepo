# Todex (TDX)

Unified AI context for Tasks, Calendar, and Docs. Successor to Take & Do. **v0:** local Docker (Postgres only), Google auth, empty `/overview`, live **Tasks list**. Calendar / Docs / GCal / guests / mentions / labels / Redis / Kanban / AI later.

| Field   | Value                                                    |
| ------- | -------------------------------------------------------- |
| Status  | Draft                                                    |
| Scope   | **TDX** (register in commitlint/branchlint when wiring)  |
| Apps    | `apps/todex-api`, `apps/todex-web` (+ `@repo/api/todex`) |
| Created | 2026-08-31                                               |

**Diagram:** [todex-architecture-v1.excalidraw](./todex-architecture-v1.excalidraw)

| Doc                                                                              | Contents                                                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [prd/v0.prd.md](./prd/v0.prd.md)                                                 | v0 slice, goals, build order                                                                       |
| [architecture.md](./architecture.md)                                             | Split, Zod `@repo/api/todex`, Docker Postgres, deferred Redis/guests/GCal/AI                       |
| [spec/v0.spec.md](./spec/v0.spec.md)                                             | Phased implementation plan + acceptance checklist                                                  |
| [data-model.md](./data-model.md)                                                 | Rules, shape and entity list, rewritten against the live schema                                    |
| [research/data-model-audit.research.md](./research/data-model-audit.research.md) | Audit of the live schema and wire contracts; what to change before freezing                        |
| [schema-reference.md](./schema-reference.md)                                     | Every table and column, one field per line                                                         |
| [flows.md](./flows.md)                                                           | Auth + Tasks CRUD now; rest later                                                                  |
| [prd/ai-agent.prd.md](./prd/ai-agent.prd.md)                                     | AI agent: conversations, jobs, runs, tool handlers. Task pack first. Draft.                        |
| [prd/space-projects-epics.prd.md](./prd/space-projects-epics.prd.md)             | Rename Board→Space and Area→Section; add Projects and Epics. Draft.                                |
| [prd/planning-knowledge-goals.prd.md](./prd/planning-knowledge-goals.prd.md)     | Planning / Knowledge labels, Goals under Planning, Knowledge templates placeholder. Draft.         |
| [prd/mcp-server-mvp.prd.md](./prd/mcp-server-mvp.prd.md)                         | Inbound MCP server: OAuth + PAT, knowledge and task tools, task context, execution results. Draft. |
| [prd/calendar-planned-vs-actual.prd.md](./prd/calendar-planned-vs-actual.prd.md) | Calendar Planned / Actual / Both, Space colors, execution slices on the timeline. Draft.           |
