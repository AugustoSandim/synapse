### `README.md`

````markdown
# Synapse

**Synapse** is an open-source, staff-level frontend reference architecture and experimental lab built as a `pnpm` + Turborepo monorepo in **TypeScript**, **React**, and **Next.js 15**.

It implements and empirically benchmarks two high-scale frontend engineering domains:

1. **Resilient Server-Driven UI (SDUI):** Recursive `Zod` runtime contract validation at the React Server Component (RSC) boundary, `Object.hasOwn` registry dispatch, and granular node-level React Error Boundaries (the **Bulkhead Pattern**).
2. **High-Throughput Analytics Workbench:** A custom `VirtualDataGrid` using sliding-window DOM recycling and GPU-accelerated `translateY` positioning, paired with an upcoming off-main-thread telemetry pipeline using **Web Workers** and **Transferable Objects (`ArrayBuffer`)**.

Every major architectural decision follows a closed-loop engineering workflow: **RFC → ADR → Implementation → Automated Benchmark**.

---

## Architecture & Documentation

All specifications, trade-off analyses, and traceability matrices live in [`docs/`](./docs/README.md):

| Artifact                                                                                                             | Description                                                         | Status                         |
| :------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------ | :----------------------------- |
| [**Architecture Index**](./docs/README.md)                                                                           | Directory structure, closed-loop workflow, and traceability matrix  | Active                         |
| [**RFC-001**](./docs/rfcs/001-sdui-contract-resilience.md) ([PDF](./docs/rfcs/rfc-001-sdui-contract-resilience.pdf)) | Runtime Contract Validation and Fault Isolation in SDUI             | Accepted _(Benchmark Pending)_ |
| [**ADR-001**](./docs/adrs/001-zod-runtime-validation.md)                                                             | Runtime Schema Validation with Zod at the Server Component Boundary | Accepted                       |
| [**ADR-002**](./docs/adrs/002-node-error-boundary.md)                                                                | Granular Node-Level Error Boundaries (Bulkhead Pattern)             | Accepted                       |

---

## Monorepo Structure

```text
synapse/
├── apps/
│   ├── catalog-streaming/     # Next.js 15 App Router SDUI streaming catalog
│   └── analytics-workbench/   # Real-time telemetry dashboard (Planned - Phase 3)
├── packages/
│   ├── sdui-engine/           # Recursive SDUI renderer, Zod schemas & NodeErrorBoundary
│   ├── ui-core/               # Design tokens (Style Dictionary), UI primitives & VirtualDataGrid
│   └── worker-pipeline/       # Web Workers + ArrayBuffer aggregation (Planned - Phase 3)
├── benchmarks/
│   └── sdui/                  # Playwright + CDP latency, heap & survival benchmarks (Next)
└── docs/
    ├── rfcs/                  # Formal specifications (Markdown + PDF)
    └── adrs/                  # Immutable MADR architecture decision records
```
````

---

## Tech Stack

- **Monorepo & Tooling:** `pnpm`, Turborepo, strict TypeScript
- **Frontend & Rendering:** Next.js 15 (App Router / RSC), React, Style Dictionary
- **Contract Validation & Resilience:** Zod (`z.lazy`), React Error Boundaries
- **Testing & Benchmarking:** Vitest, React Testing Library, Playwright + Chrome DevTools Protocol (CDP)

---

## Getting Started

### Prerequisites

- **Node.js** `>= 20`
- **pnpm** `>= 9`

### Installation & Commands

```bash
# Install dependencies across all workspace packages
pnpm install

# Start development servers
pnpm dev

# Run unit and integration test suites (Vitest + RTL)
pnpm test

# Build all apps and packages
pnpm build

```

---

## Roadmap

- [x] **Phase 1 — Foundation & SDUI Engine:** Monorepo setup, design tokens, `@synapse/sdui-engine` (Zod validation, `Object.hasOwn` registry, `NodeErrorBoundary`), and `apps/catalog-streaming`.
- [x] **Phase 2 — Virtualization & Formal Specs:** Custom `VirtualDataGrid` in `@synapse/ui-core`, unit tests, `RFC-001`, `ADR-001`, and `ADR-002`.
- [ ] **Phase 2.5 — Empirical SDUI Benchmarks:** Deterministic dataset generator (50 / 500 / 2,000 nodes + fault injection) and Playwright/CDP benchmark runner in `benchmarks/sdui/`.
- [ ] **Phase 3 — Browser Concurrency:** `RFC-002`, `@synapse/worker-pipeline` (Web Workers + `ArrayBuffer` Transferable Objects), `apps/analytics-workbench`, and Main Thread vs. Worker FPS/INP benchmarks.

---

## License

This project is licensed under the [MIT License](https://www.google.com/search?q=./LICENSE).
