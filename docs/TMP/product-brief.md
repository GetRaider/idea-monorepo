# Tempo: Product Brief

Code: `TMP` | Apps: `apps/tempo` | Status: draft | Updated: 2026-12-15

Drafted from the Tempo PRDs in [`prd/`](./prd/) and `apps/tempo/package.json`. The PRDs describe features, not the product, so several basics are open questions for the owner.

## What it is

A lightweight desktop focus timer and stopwatch that records work sessions and shows factual analytics about them. Electron app with local SQLite storage.

## Users

Not stated in the docs; see Open product questions.

## Problem

Starting a focused session should take one action, and afterwards the person should see how much they actually worked, how consistently, and on which activities, without an abstract productivity score ([analytics PRD](./prd/update-analytics.prd.md)).

## Principles

- Clock-first: the Focus screen is about the running session; setup stays minimal ([focus shell PRD](./prd/tempo-v2-focus-shell.prd.md)).
- One Start: activities are selected, then started from one place.
- Analytics stay simple and factual: tracked time, consistency, time by activity, focus vs break time. No productivity score.
- Local-first: sessions and activities live in local SQLite.

## Product boundaries

- In: focus timer and stopwatch, activities, breaks and pause, history, analytics, tray actions and hidden-window alerts, settings.
- Out: anything not covered by the PRDs above; to be confirmed by the owner.

## Key terms

- **Activity:** a saved, reusable session name ("My Activities"); replaces "Regular Session".
- **Session:** one tracked run of the timer or stopwatch, with scope text.
- **Break:** rest time, tracked separately from focus time.

## Current state

v2 focus shell, UX and visual redesign, break timer, tray notifications and analytics are specified in [`prd/`](./prd/), with mocks in [`design/mocks/`](./design/mocks/).

## Open product questions

- Who is the user: the owner only, or a product for others? This decides distribution, signing and updates.
- Is sync across devices ever in scope, or is Tempo local-only by design?
- Should Tempo integrate with Todex execution tracking, or stay standalone?
