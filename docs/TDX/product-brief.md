# Todex: Product Brief

Code: `TDX` | Apps: `apps/todex-api`, `apps/todex-web`, `apps/todex-landing`, `apps/todex-desktop`, `@repo/api/todex` | Status: draft | Updated: 2026-12-15

Drafted from existing docs ([v0 PRD](./prd/v0.prd.md), [architecture](./architecture.md), [landing PRD](./prd/todex-landing.prd.md)). Needs owner review: anything not stated in those docs is under Open product questions.

## What it is

An AI-native Work OS: planning, knowledge and execution live together in one context for people and AI agents. Execution-first. Successor to Take & Do.

## Users

Solo founders and small teams (landing positioning). The current product is single-user per workspace; teams come later.

## Problem

Planning, notes and execution sit in separate tools, so neither the person nor an AI agent has the whole context. Take & Do had user-level tenancy, anonymous auth and no document or mention graph, so it could not grow into that context.

## Principles

- Execution-first: tasks and their execution are the wedge; knowledge and planning serve them.
- One context: tasks, calendar and docs link to each other (mentions, relations), so an AI agent can use the same context as the person.
- Workspace tenancy from day one; shared Zod contracts (`@repo/api/todex`) between API and web.
- Claims stay honest: no "replaces every tool", "fully autonomous AI" or guarantees we cannot prove.

## Product boundaries

- In: tasks (spaces, sections, projects, epics), calendar with planned vs actual time, knowledge documents and database tables, goals, execution tracking, an AI agent and an MCP server for external agents, a desktop shell and a public landing with a waitlist.
- Out for now: public signup in production (waitlist instead), guests, multi-workspace membership, Google Calendar sync (planned later, bidirectional).

## Key terms

- **Workspace:** tenancy boundary; a user owns one today.
- **Space, Section, Project, Epic:** task hierarchy ([PRD](./prd/space-projects-epics.prd.md)).
- **Knowledge:** documents and database tables ([spec](./spec/knowledge-v2.spec.md)).
- **Execution:** tracked work on a task, shown against the plan on the calendar.

## Current state

v0 (Google auth, workspace, tasks) is built; feature work continues on tasks, calendar, knowledge, AI agent and MCP. Reference: [README](./README.md), [data model](./data-model.md), [schema reference](./schema-reference.md). Most PRDs are drafts; approved specs: calendar autoscale, knowledge v2, landing waitlist, UI motion.

## Open product questions

- When do teams (multi-member workspaces) become a goal, and what changes in tenancy?
- What is the paid offer, if any, behind the waitlist?
- Which AI agent capabilities ship first, and what may the agent do without confirmation?
