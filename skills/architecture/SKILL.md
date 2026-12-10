---
name: architecture
description: Understanding data flow, domain patterns, cross-domain dependencies, and architectural constraints
---

# Architecture Guide

For comprehensive architecture documentation, read [docs/CODEBASE_OVERVIEW.md](../../docs/CODEBASE_OVERVIEW.md).

Before backend architecture decisions or implementation, use the [implementation patterns guide](../../docs/agents/implementation-patterns.md) to select applicable examples and aspects; use its UI route only when planning or changing UI.

## Key Reminders

**Three-phase data pipeline:**
1. **Init** - Instantiate fresh domain instances per snapshot and load shared static game data
2. **Parse** - Extract raw data from cloud save (NO cross-domain access, NO calculations)
3. **Calculate** - Execute declared capability steps compiled in topological dependency order

**Declared capability pipeline:**
- Each domain registers its key in `DomainRegistry` and its produced stage IDs in `CapabilityMap` via `declare module './pipeline/capabilities'` (see `data/domain/pipeline/capabilities.ts`).
- Every domain automatically exposes a `<domainKey>.parsed` capability after the Parse phase.
- Calculation stages are declared with `defineStep({ id, owner, requires, run, fallback? })` (from `data/domain/base/pipeline.ts`) and added to `calculationPipelineSteps` in `data/domain/idleonData.tsx`.
- `compilePipeline` topologically sorts all steps at module startup and fails immediately on missing prerequisites, duplicate capabilities, or cycles.
- Each step mutates only its `owner` domain and reads settled upstream inputs through `deps.get(...)` (typed against `requires` and `AllCapabilities`). In test mode, `executePipeline` wraps dependencies in a diagnostic read-only Proxy to catch accidental foreign writes.

**Critical architectural rules:**
- Parse phase must NEVER access other domains or perform calculations
- Never mutate a foreign domain inside a calculation step; split multi-stage domains into separate capabilities when downstream domains need intermediate values
- Keep heavy page-only views lazy on demand (WeakMap-cached per `AccountSnapshot`) instead of computing them during core snapshot build
- Auto-generated directories MUST NOT be modified: `data/domain/data/`, `data/domain/enum/`, `data/domain/model/`

**Adding or updating a calculation step:**
1. Register the domain in `DomainRegistry` (if new) and add its capability IDs to `CapabilityMap`
2. Declare each stage with `defineStep`, listing every upstream capability it reads in `requires`
3. Register the step in `calculationPipelineSteps` in `data/domain/idleonData.tsx`
4. Ensure terminal steps are reachable by `alerts.core` if alerts or terminal snapshot checks depend on them
5. Verify with `tests/pipeline/calculation-pipeline.test.ts` and domain tests (including topological-order determinism)

**Data sync command:**
```bash
cp -r ../IdleonWikiBot/exported/ts/* data/domain/
```
