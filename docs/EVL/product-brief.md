# Evolin: Product Brief

Code: `EVL` | Apps: `apps/evolin`, `apps/evolin-api`, `@repo/evolin-shared` | Status: draft | Updated: 2026-12-15

Drafted from the [MVP PRD](./prd/evolin.prd.md) (Draft v0.2). The PRD tags statements as Decided, Assumption, Open or Deferred; this brief keeps those tags where they matter.

## What it is

A habit formation product that helps people turn intentional actions into automatic behavior. Positioned as habit establishment, not habit tracking: build the habit, keep the change, stop tracking it. [Decided]

## Users

One individual adult with personal health and productivity habits; web first; no accounts in the MVP. [Assumption]

## Problem

Habit trackers record activity instead of building behavior: they encourage permanent tracking, lean on streaks, punish missed days and allow too many habits at once. [Decided]

## Principles

- Establish habits rather than track them forever; an established habit leaves daily tracking.
- Few active habits: capacity is limited per life area.
- Realistic minimum action and explicit criteria for "done" and "established".
- Missed, skipped or unmarked days are not failures and do not reset progress; skipping needs a reason.
- Streaks are a secondary motivator only, never the measure of progress.

## Product boundaries

- In (MVP): Today check-in, board (Backlog, Establishing, Established), create and edit habits, check-in with reasons, life areas with limits, practice history, rule-based transition to Established. [Decided]
- Out (MVP): authentication, onboarding, templates, analytics dashboards, notifications, AI, social, native mobile, offline, cloud hosting. [Decided]
- Deferred: automaticity check before Established; Paused state. [Deferred]

## Key terms

- **Life area:** a group of habits with its own limit on habits being established.
- **Checkpoint:** one scheduled occurrence of a habit with a status.
- **Establishing / Established:** in active practice / sustainable enough to leave daily tracking.

## Current state

MVP in progress, Expo Web with a NestJS API. Full requirements: [MVP PRD](./prd/evolin.prd.md); the larger earlier document is [evolin-mvp](./prd/evolin-mvp.prd.md) (superseded where they differ).

## Open product questions

- ICP, pricing and monetization. [Open]
- What happens to unmarked checkpoints at day end (PRD §11, Q3). [Open]
- Whether `evolin-mvp.prd.md` should be merged into or archived behind `evolin.prd.md`.
