# ADR-001: Runtime Schema Validation with Zod at the Server Component Boundary

- **Status:** Accepted
- **Date:** 2026-12-05
- **RFC:** [RFC-001: Runtime Contract Validation and Fault Isolation in SDUI](../rfcs/001-sdui-contract-resilience.md)
- **Scope:** `@synapse/sdui-engine`, `apps/catalog-streaming`
- **Superseded by:** —

## 1. Context and Problem Statement

In Synapse's Server-Driven UI (SDUI) architecture, the backend controls layout composition by sending a recursive JSON tree (`SDUINode`) to the frontend. Because TypeScript provides only compile-time guarantees, contract drift—such as missing required fields, malformed prop types, or corrupted payloads—can bypass static checks and trigger runtime failures during rendering.

We need a runtime validation strategy that enforces structural integrity at the ingestion boundary (RFC-001 `REQ-01`) while keeping the component registry isolated on the client side to respect Next.js React Server Component (RSC) serialization boundaries (`REQ-03`).

## 2. Decision Drivers

- **Single Source of Truth:** Avoid maintaining duplicate TypeScript interfaces and separate runtime schemas that can drift out of sync.
- **Recursive Tree Support:** Native ergonomic support for self-referencing tree structures (`SDUINode` with nested `children`).
- **RSC Boundary Compatibility:** Ability to execute `safeParse` inside Next.js Server Components before passing serialized payloads to Client Components.
- **Latency Budget:** Median parse overhead should stay under 16ms for typical production screens up to 200 nodes (RFC-001 `REQ-07`).

## 3. Considered Options

1. **Zod (`z.lazy` recursive schema)** _(Chosen)_
2. **Ajv (JSON Schema pre-compiled validators)**
3. **Valibot (modular tree-shakeable validator)**
4. **No runtime validation (TypeScript static types only)**

## 4. Decision Outcome

Chosen option: **Zod (`z.lazy`)** executed via `SDUIScreenSchema.safeParse(payload)` at the Server Component entry point (`apps/catalog-streaming`).

Zod provides first-class TypeScript type inference (`z.infer`), eliminating schema-to-type drift across the monorepo. Running validation at the RSC boundary ensures malformed payloads are rejected before reaching the browser and prevents shipping Zod's validation runtime to the client bundle unless explicitly required by client-side mutations.

### Positive Consequences

- **Contract Safety:** Malformed root payloads fail fast with structured diagnostic errors before React hydration begins.
- **High Maintainability (ISO/IEC 25010):** Component schemas and inferred TypeScript types live in `@synapse/sdui-engine` as a single source of truth.
- **Defense in Depth:** Pairs cleanly with `Object.hasOwn` registry lookups (`REQ-02`) to prevent Prototype Pollution and unexpected prop injection.

### Negative Consequences (Trade-offs)

- **Parse Overhead:** Zod's recursive `z.lazy` parsing is slower than pre-compiled JSON Schema validators (Ajv) and introduces linear O(N) CPU cost as node count scales.
- **Bundle Footprint:** If future features require client-side re-validation (e.g., WebSocket SDUI patches), Zod adds more JavaScript footprint than Valibot.
- **Strictness vs. Evolution:** Overly rigid schemas can reject minor backend additions unless unknown fields are intentionally stripped or handled via `.passthrough()` / graceful fallback rules.

## 5. Revisit Triggers (Empirical Validation)

This decision will be empirically evaluated by the benchmark suite in `benchmarks/sdui/` (RFC-001 Section 7). It MUST be revisited if:

- Median parse + mount overhead exceeds **16ms** on the 50-node dataset or **50ms** on the 500-node dataset under 4x CPU throttling.
- Heap memory usage increases by more than **20%** compared to the unvalidated baseline.

If triggered, migration to **Ajv** (for server-side throughput) or **Valibot** (for client bundle efficiency) will be proposed via a superseding ADR.

## 6. References

- [RFC-001](../rfcs/001-sdui-contract-resilience.md) — Sections 3.1, 3.3, 6, and 7.
- ISO/IEC 25010:2023 — _Reliability_, _Performance Efficiency_, and _Maintainability_.
- React Documentation — _React Server Components Serialization Boundaries_.
