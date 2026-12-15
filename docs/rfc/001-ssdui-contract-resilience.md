# RFC-001: Runtime Contract Validation and Fault Isolation in Server-Driven UI (SDUI)

- **RFC ID:** RFC-001
- **Status:** Accepted _(REQ-07 benchmark failed on committed run — ADR/budget revisit)_
- **Author:** Augusto Sandim
- **Date:** 2026-12-05
- **Scope:** `@synapse/sdui-engine`, `@synapse/ui-core`, `apps/catalog-streaming`
- **Derived ADRs:** [ADR-001](../adrs/001-zod-runtime-validation.md), [ADR-002](../adrs/002-node-error-boundary.md)

---

## 1. Summary

This RFC specifies the runtime contract validation and fault-isolation architecture for **Synapse's** Server-Driven UI (SDUI) engine. By combining recursive schema validation (`Zod`) at the Next.js React Server Component (RSC) boundary with granular, node-level React Error Boundaries (the **Bulkhead Pattern**), the engine prevents malformed backend payloads and localized component exceptions from cascading into full-screen crashes, while maintaining strict rendering and memory budgets.

---

## 2. Problem Statement & Motivation

In an SDUI architecture, the backend dynamically dictates the frontend component tree via JSON payloads. While this decouples UI releases from client deployments, it introduces three critical failure modes that static TypeScript checks cannot prevent:

1. **Contract Drift:** Backend deployments may emit missing required props, invalid data types, or unrecognized component identifiers.
2. **Prototype Pollution & Unsafe Dispatch:** Naive registry lookups (e.g., `registry[node.type]`) can resolve inherited `Object.prototype` properties (`constructor`, `toString`), causing unpredictable runtime behavior.
3. **Global Blast Radius:** In React, an uncaught rendering exception in a single leaf node unmounts the entire component tree up to the nearest Error Boundary, resulting in a White Screen of Death (WSoD) even when 95%+ of the screen is healthy.

Synapse requires a formal resilience layer that guarantees structural safety, isolates rendering faults to individual nodes, respects Next.js 15 RSC serialization boundaries, and quantifies its own CPU and memory overhead empirically.

---

## 3. Architecture & Design

### 3.1 Runtime Schema Validation (Ingestion Boundary)

All incoming SDUI payloads are validated recursively using a `Zod` schema (`SDUIScreenSchema` built with `z.lazy`) before reaching the client renderer.

- **Single Source of Truth:** TypeScript types (`SDUINode`, `SDUIScreen`) are inferred directly via `z.infer` inside `@synapse/sdui-engine`.
- **Fail-Fast Root Validation:** `SDUIScreenSchema.safeParse(payload)` executes at the server entry point. Malformed root envelopes return structured validation diagnostics rather than hydrating broken trees.

### 3.2 Fault Isolation (Bulkhead Pattern)

Inside `SDUINodeRenderer`, every resolved node is wrapped in a dedicated class-based `NodeErrorBoundary`:

- **Granular Containment:** If a component throws during render, only that node degrades; sibling and ancestor nodes remain mounted and interactive.
- **Safe Registry Dispatch:** Component resolution strictly uses `Object.hasOwn(registry, node.type)` to block prototype chain lookups.
- **Self-Healing Reset:** Each boundary is keyed using the node's identity and prop state so that incoming corrected payloads automatically reset the boundary's error state.

### 3.3 RSC Serialization Boundary

Next.js 15 Server Components cannot pass non-serializable values (such as React component constructors or functions) across the server-to-client boundary.

- **Server Responsibility (`apps/catalog-streaming`):** Fetch payload, execute `SDUIScreenSchema.safeParse`, and pass the validated, plain-JSON tree to the client root.
- **Client Responsibility (`@synapse/sdui-engine`):** Maintain the `ComponentRegistry` strictly inside a `'use client'` module, resolve components safely, and wrap each node in `NodeErrorBoundary`.

---

## 4. Normative Requirements

The keywords **MUST**, **SHOULD**, and **MAY** are interpreted as described in RFC 2119.

| ID         | Requirement                                                                                                                                                                                                                               | Verification                        |
| :--------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------- |
| **REQ-01** | Incoming SDUI payloads **MUST** be validated against `SDUIScreenSchema` via `safeParse` at the ingestion boundary before client rendering.                                                                                                | Vitest schema suite                 |
| **REQ-02** | Component registry lookups **MUST** use `Object.hasOwn(registry, node.type)` to prevent Prototype Pollution.                                                                                                                              | Vitest security/registry suite      |
| **REQ-03** | The component registry **MUST** reside exclusively inside a Client Component to preserve Next.js RSC serialization boundaries.                                                                                                            | Next.js build & integration tests   |
| **REQ-04** | Every rendered SDUI node **MUST** be isolated by a granular `NodeErrorBoundary` so localized exceptions do not unmount sibling or parent nodes.                                                                                           | Vitest + RTL fault-injection tests  |
| **REQ-05** | Unknown node types or caught render errors **MUST** render a diagnostic fallback in `development` and collapse silently (`null`) in `production`.                                                                                         | Vitest environment tests            |
| **REQ-06** | Every caught exception or unknown node **MUST** emit a structured telemetry event containing `nodeId`, `nodeType`, and error stack/reason.                                                                                                | Vitest spy/telemetry assertions     |
| **REQ-07** | Median parse + mount overhead **SHOULD** remain $\le 16\text{ms}$ for typical screens ($\le 200$ nodes / 50-node benchmark) and $\le 50\text{ms}$ for 500-node trees under 4x CPU throttling, with heap overhead $\le 20\%$ vs. baseline. | `benchmarks/sdui/` Playwright + CDP |

---

## 5. Observability & Recovery Strategy

When `NodeErrorBoundary` catches an exception (`componentDidCatch`) or `SDUINodeRenderer` encounters an unregistered `node.type`:

1. **Structured Telemetry:** Emit `{ event: 'sdui_node_failure', nodeId, nodeType, error, timestamp }` to the configured observability sink.
2. **Environment-Aware Fallback:**
   - `development`: Render a non-intrusive diagnostic card displaying `nodeId`, `nodeType`, and the error message.
   - `production`: Return `null` so layout flow collapses cleanly without exposing internal errors to end users.
3. **Automatic Recovery:** When a subsequent server payload updates the failing node's props or version, the boundary key changes, forcing React to remount a clean instance.

---

## 6. Trade-offs & Risk Analysis

| Area                      | Accepted Trade-off                                                                                                                                | Mitigation / Revisit Path                                                                                                   |
| :------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------- |
| **Validation Throughput** | `Zod` (`z.lazy`) incurs higher linear $O(N)$ CPU overhead than pre-compiled JSON Schema validators (`Ajv`) and a larger footprint than `Valibot`. | Tracked in [ADR-001](../adrs/001-zod-runtime-validation.md); migrate if `REQ-07` latency budget is breached.                |
| **React Fiber Depth**     | Wrapping every node in `NodeErrorBoundary` doubles Fiber wrapper depth, increasing mount latency and `JSHeapUsedSize` on massive trees.           | Tracked in [ADR-002](../adrs/002-node-error-boundary.md); downgrade to section-level boundaries via feature flag if needed. |
| **Boundary Key Cost**     | Using `JSON.stringify(node.props)` in the boundary `key` creates CPU and GC pressure on nodes with large prop arrays.                             | Replace with a backend-provided `node.version` token or shallow hash if profiling flags GC spikes.                          |

---

## 7. Experimental Evaluation & Benchmark Protocol

To validate the architecture empirically, `benchmarks/sdui/` will execute an automated Playwright + Chrome DevTools Protocol (CDP) suite.

### 7.1 Hypotheses

- **H1 (Performance Efficiency):** Combining Zod validation and node-level Error Boundaries stays within the `REQ-07` latency ($\le 16\text{ms}$ at 50 nodes; $\le 50\text{ms}$ at 500 nodes) and memory ($\le +20\%$ heap) budgets.
- **H2 (Fault Tolerance):** Under 5% and 20% localized fault injection, Variant C preserves 100% of healthy sibling nodes, whereas the unprotected baseline suffers a 0% screen survival rate (full unmount).

### 7.2 Test Matrix

- **Synthetic Datasets (Deterministic Seed):** 50 nodes (typical), 500 nodes (dense), and 2,000 nodes (stress test).
- **Fault Injection Rates:** 0% (clean), 5% (localized), and 20% (degraded).
- **Execution Environment:** Chromium headless via Playwright, 4x CPU throttling via CDP, 30 measured runs per configuration (after 5 warm-up runs).
- **Variants Compared:**
  1. **Baseline:** Raw rendering without Zod or `NodeErrorBoundary`.
  2. **Variant A:** Zod validation only.
  3. **Variant B:** `NodeErrorBoundary` only.
  4. **Variant C (Full):** Zod validation + `NodeErrorBoundary`.

### 7.3 Metrics & Go/No-Go Criteria

Collected per variant (reporting **median, p95, p99, and standard deviation**):

- Schema parse duration (`ms`)
- Initial React mount duration (`ms`)
- Heap memory delta (`JSHeapUsedSize` via CDP)
- Functional survival rate (`%` of healthy nodes rendered under fault injection)

**No-Go / Revisit Trigger:** If Variant C exceeds **16ms** (50 nodes) or **50ms** (500 nodes) median overhead, or exceeds **+20%** heap memory over Baseline, the corresponding ADR (`ADR-001` or `ADR-002`) MUST be superseded.

---

## 8. Rollback & Mitigation Plan

If empirical benchmarks or production telemetry breach `REQ-07`:

1. **Key Optimization:** Replace `JSON.stringify(node.props)` with a lightweight `node.version` field.
2. **Boundary Granularity Toggle:** Switch `SDUINodeRenderer` via feature flag from node-level to section-level Error Boundaries while preserving a root `ScreenErrorBoundary`.
3. **Validator Swap:** Replace `Zod` at the RSC boundary with pre-compiled `Ajv` validators (for server throughput) or `Valibot` (for client bundle size) via a superseding ADR.

---

## 9. Derived ADRs & References

- [ADR-001: Runtime Schema Validation with Zod at the Server Component Boundary](../adrs/001-zod-runtime-validation.md)
- [ADR-002: Granular Node-Level Error Boundaries (Bulkhead Pattern)](../adrs/002-node-error-boundary.md)
- ISO/IEC 25010:2023 — _Systems and software Quality Requirements and Evaluation (SQuaRE)_.
- Nygard, M. T., _Release It! Design and Deploy Production-Ready Software_ (Bulkhead Pattern).
- RFC 2119 — _Key words for use in RFCs to Indicate Requirement Levels_.
