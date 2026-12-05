# ADR-002: Granular Node-Level Error Boundaries (Bulkhead Pattern)

- **Status:** Accepted
- **Date:** 2026-12-05
- **RFC:** [RFC-001: Runtime Contract Validation and Fault Isolation in SDUI](../rfcs/001-sdui-contract-resilience.md)
- **Scope:** `@synapse/sdui-engine`, `@synapse/ui-core`
- **Superseded by:** —

## 1. Context and Problem Statement

Even when an SDUI payload passes structural schema validation, individual UI components can still throw unhandled runtime exceptions during rendering (e.g., unexpected edge-case data, malformed media URLs, or third-party hook failures). In React, an uncaught rendering error unmounts the entire component tree up to the nearest Error Boundary, causing a full-screen crash (_White Screen of Death_) even if 95% of the page is healthy.

We need a fault-isolation mechanism that contains rendering failures to the smallest possible blast radius (RFC-001 `REQ-04`), supports graceful degradation for unknown node types (`REQ-05`), and allows automatic recovery when updated payloads arrive.

## 2. Decision Drivers

- **Zero Cascading Failures:** A runtime exception in one leaf or section node MUST NOT unmount sibling or ancestor components.
- **Environment-Aware Degradation:** Render diagnostic fallbacks in `development` while collapsing silently (`null`) in `production`.
- **Self-Healing State Reset:** Recover automatically if the server pushes a corrected payload for a previously failed node.
- **Observability:** Emit structured telemetry (`nodeId`, `nodeType`, stack trace) on every caught exception (`REQ-06`).

## 3. Considered Options

1. **Node-Level `NodeErrorBoundary` wrapping every rendered SDUI node** _(Chosen)_
2. **Root-Level `ScreenErrorBoundary` only**
3. **Section-Level Error Boundaries (wrapping only top-level layout sections)**
4. **Imperative `try/catch` inside render functions** _(Invalid in React for catching child lifecycle/render exceptions)_

## 4. Decision Outcome

Chosen option: **Node-Level `NodeErrorBoundary`** applied recursively inside `SDUINodeRenderer` (implementing the **Bulkhead Pattern**).

Every resolved node is wrapped in a dedicated class-based `NodeErrorBoundary` keyed by its `nodeId` and serialized prop state. If a component throws during render, only that node degrades gracefully while all sibling and parent nodes remain interactive and intact.

### Positive Consequences

- **Maximum Functional Availability:** Preserves 100% of healthy sibling components during localized runtime faults (RFC-001 `H2`).
- **Targeted Diagnostics:** Each boundary knows the exact `nodeId` and `nodeType` that failed, producing actionable observability events instead of generic screen-level crash logs.
- **Automatic Recovery:** Incorporating node identity and state into the boundary's `key` resets error state automatically when corrected props are received.

### Negative Consequences (Trade-offs)

- **Deeper React Fiber Tree:** Wrapping every node doubles the component wrapper depth in the Fiber tree, increasing initial mount time and memory footprint (`JSHeapUsedSize`) on large trees (500–2,000+ nodes).
- **Key Serialization Cost:** Computing `JSON.stringify(node.props)` for the boundary `key` introduces CPU and GC pressure on nodes with large nested prop arrays (such as dense media carousels).
- **Class Component Overhead:** React Error Boundaries still require class components, adding minor allocation overhead per instance compared to pure function components.

## 5. Revisit Triggers (Empirical Validation)

This decision will be empirically evaluated in `benchmarks/sdui/` by comparing Variant B (Boundary only) and Variant C (Zod + Boundary) against the unprotected baseline (RFC-001 Section 7). It MUST be revisited if:

- `NodeErrorBoundary` instantiation or `JSON.stringify(node.props)` key generation causes memory usage to exceed the baseline by more than **20%**, or pushes mount latency past **50ms** on the 500-node dataset.

**Planned Mitigation / Rollback:**

1. Replace `JSON.stringify(node.props)` with a lightweight `node.version` token or shallow hash provided by the backend.
2. If Fiber tree depth remains a bottleneck on massive screens, downgrade granularity via feature flag to **Section-Level Boundaries** while keeping `ScreenErrorBoundary` at the root.

## 6. References

- [RFC-001](../rfcs/001-sdui-contract-resilience.md) — Sections 3.2, 5, 6, 7, and 8.
- Nygard, M. T., _Release It! Design and Deploy Production-Ready Software_ (Bulkhead Pattern), Pragmatic Bookshelf.
- ISO/IEC 25010:2023 — _Reliability (Fault Tolerance & Recoverability)_ and _Performance Efficiency_.
