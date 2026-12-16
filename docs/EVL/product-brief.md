# Evolin: Product Brief

Code: `EVL` | Apps: `apps/evolin`, `apps/evolin-api`, `@repo/evolin-shared` | Status: draft | Updated: 2026-12-16

Drafted from the [MVP PRD](./prd/evolin.prd.md) (Draft v0.3). The PRD tags statements as Decided, Assumption, Open or Deferred; this brief keeps those tags where they matter.

## What it is

A habit formation product that helps people turn intentional actions into automatic behavior. Positioned as habit establishment, not habit tracking: build the habit, keep the change, stop tracking it. [Decided]

## Users

One adult with an account and their own habits. No workspace. Web first. Other people's public habits can be copied, and up to five people can share a challenge. [Decided]

## Problem

Habit trackers record activity instead of building behavior: they encourage permanent tracking, lean on streaks, punish missed days and allow too many habits at once. [Decided]

## Principles

- Establish habits rather than track them forever; an established habit leaves daily tracking.
- Few active habits: capacity is limited per life area, per user.
- Realistic minimum action and explicit criteria for "done" and "established".
- Missed, skipped or unmarked days are not failures and do not reset progress; skipping needs a reason.
- Streaks are a secondary motivator only, never the measure of progress.
- A copied habit still needs the copier's own why.

## Product boundaries

- In (MVP): accounts, Today check-in, board (Backlog, Establishing, Established), create and edit habits, optional clock time on the trigger, check-in with reasons, life areas with limits, practice history, establishment review when the 30-day / 90% rule is met, public or private habits, marketplace copy, challenges of up to 5. [Decided]
- Out (MVP): goals, onboarding, analytics dashboards, notifications, AI, verified celebrity accounts, native mobile, offline, cloud hosting. [Decided]
- Deferred: automaticity check before Established; Paused state. [Deferred]

## Key terms

- **Life area:** a group of habits with its own limit on habits being established.
- **Checkpoint:** one scheduled occurrence of a habit with a status.
- **Establishing / Established:** in active practice / sustainable enough to leave daily tracking. The 90% rule makes a habit eligible; the user decides.
- **Challenge:** a public habit up to five people join, each with their own why and check-ins.

## Current state

MVP in progress, Expo Web with a NestJS API. Full requirements: [MVP PRD](./prd/evolin.prd.md); the larger earlier document is [evolin-mvp](./prd/evolin-mvp.prd.md) (superseded where they differ).

## Open product questions

- ICP, pricing and monetization. [Open]
- What happens to unmarked checkpoints at day end (PRD §11, Q3). [Open]
- Whether `evolin-mvp.prd.md` should be merged into or archived behind `evolin.prd.md`.
