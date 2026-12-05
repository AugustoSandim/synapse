### `docs/README.md`

````markdown
# Synapse Architecture Documentation

This directory houses the formal engineering specifications, architectural decisions, and empirical traceability records for the **Synapse** monorepo. Every major technical choice follows a closed-loop workflow: **RFC -> ADR -> Implementation -> Benchmark**.

## Directory Structure

```text
docs/
├── README.md                                  # Architecture index & traceability guide
├── rfcs/
│   ├── 001-sdui-contract-resilience.md        # RFC-001 source specification
│   └── rfc-001-sdui-contract-resilience.pdf   # RFC-001 formal PDF export
└── adrs/
    ├── 001-zod-runtime-validation.md          # ADR-001: Zod validation at RSC boundary
    └── 002-node-error-boundary.md             # ADR-002: Node-level Error Boundaries
```
````

---

## 1. Request for Comments (RFCs)

RFCs define broad architectural problems, normative requirements (`REQ-XX`), falsifiable hypotheses, and experimental evaluation protocols.

| ID          | Title                                                                        | Status                         | Scope                                                  | Artifacts                                                                                                                                                               |
| ----------- | ---------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **RFC-001** | Runtime Contract Validation and Fault Isolation in SDUI                      | Accepted _(Benchmark Pending)_ | `@synapse/sdui-engine`, `apps/catalog-streaming`       | [Markdown](https://www.google.com/search?q=./rfcs/001-sdui-contract-resilience.md) · [PDF](https://www.google.com/search?q=./rfcs/rfc-001-sdui-contract-resilience.pdf) |
| **RFC-002** | Off-Main-Thread Telemetry Processing with Web Workers & Transferable Objects | Planned                        | `@synapse/worker-pipeline`, `apps/analytics-workbench` | _Pending_                                                                                                                                                               |

---

## 2. Architecture Decision Records (ADRs)

ADRs follow the **MADR (Markdown Any Decision Records)** format. Each file captures a single, atomic architectural decision derived from an RFC, documenting its trade-offs and empirical revisit triggers.

| ID          | Title                                                               | Status   | Source RFC                                                                        | Scope                                            | Document                                                                                              |
| ----------- | ------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| **ADR-001** | Runtime Schema Validation with Zod at the Server Component Boundary | Accepted | [RFC-001](https://www.google.com/search?q=./rfcs/001-sdui-contract-resilience.md) | `@synapse/sdui-engine`, `apps/catalog-streaming` | [001-zod-runtime-validation.md](https://www.google.com/search?q=./adrs/001-zod-runtime-validation.md) |
| **ADR-002** | Granular Node-Level Error Boundaries (Bulkhead Pattern)             | Accepted | [RFC-001](https://www.google.com/search?q=./rfcs/001-sdui-contract-resilience.md) | `@synapse/sdui-engine`, `@synapse/ui-core`       | [002-node-error-boundary.md](https://www.google.com/search?q=./adrs/002-node-error-boundary.md)       |

---

## 3. Traceability Guide

Synapse enforces bidirectional traceability between specifications, code, and empirical evidence so architectural assumptions can be audited and reproduced.

### Closed-Loop Workflow

1. **Specify (RFC):** Define the problem statement, normative requirements (`REQ-XX`), latency/memory budgets, and benchmark protocol.
2. **Decide (ADR):** Extract each concrete technical choice into an immutable ADR containing _Decision Drivers_, _Considered Options_, _Trade-offs_, and objective _Revisit Triggers_.
3. **Implement (Packages & Apps):** Enforce contracts using strict TypeScript, runtime schemas, and automated unit/integration tests (`Vitest` + `React Testing Library`).
4. **Validate (Benchmarks):** Execute automated experiments (`benchmarks/`) to verify performance budgets. If a benchmark breaches a _Revisit Trigger_, the corresponding ADR must be superseded rather than silently edited.

### Traceability Matrix

| RFC         | Derived ADRs | Normative Focus                                                    | Implementation Packages                                | Validation & Benchmarks                                                              |
| ----------- | ------------ | ------------------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| **RFC-001** | `ADR-001`    | Runtime schema validation (`REQ-01`, `REQ-02`, `REQ-03`, `REQ-07`) | `@synapse/sdui-engine`, `apps/catalog-streaming`       | Vitest schema/registry suites · `benchmarks/sdui/` (parse overhead & heap)           |
| **RFC-001** | `ADR-002`    | Fault isolation & observability (`REQ-04`, `REQ-05`, `REQ-06`)     | `@synapse/sdui-engine`, `@synapse/ui-core`             | Vitest boundary/fallback suites · `benchmarks/sdui/` (mount latency & survival rate) |
| **RFC-002** | _TBD_        | Main-thread vs. Web Worker concurrency (`ArrayBuffer` transfers)   | `@synapse/worker-pipeline`, `apps/analytics-workbench` | `benchmarks/workers/` (FPS, INP, heap memory) _(Planned)_                            |

---

## 4. Authoring & Lifecycle Rules

- **One Decision per ADR:** Keep decisions decoupled (e.g., validation library vs. error boundary granularity) so a single choice can be replaced without invalidating unrelated guarantees.
- **Immutability:** Once an ADR reaches `Accepted`, never rewrite its historical rationale. If empirical benchmarks or requirements force a change, create a new ADR and update the previous record's status to `Superseded by ADR-NNN`.
- **Naming Convention:** Use zero-padded sequential prefixes and kebab-case slugs: `NNN-short-decision-title.md`.
- **Status Lifecycle:**
- `Draft`: Work in progress, open for revision.
- `Proposed`: Ready for architectural review.
- `Accepted`: Active decision enforced in the codebase.
- `Superseded`: Replaced by a newer ADR (must link to the replacement).
- `Deprecated`: No longer applicable due to scope removal.

```

<ElicitationsGroup message="Com a documentação da RFC-001 e dos ADRs indexada, qual passo você quer atacar agora?">
  <Elicitation label="Criar o gerador de datasets e benchmark da RFC-001" query="Crie a estrutura inicial de benchmarks/sdui/ com o gerador determinístico de árvores SDUI (50, 500 e 2.000 nós com injeção de falhas) e o script Playwright + CDP seguindo o protocolo da RFC-001."/>
  <Elicitation label="Atualizar o README raiz do monorepo Synapse" query="Atualize o README.md da raiz do monorepo Synapse em inglês conectando a visão geral do projeto, arquitetura dos pacotes e os links para docs/README.md, RFC-001 e ADRs."/>
  <Elicitation label="Estruturar a RFC-002 para Web Workers e telemetria" query="Estruture a RFC-002 em inglês para a Fase 3 do Synapse, cobrindo processamento de telemetria off-main-thread com Web Workers, Transferable Objects (ArrayBuffer) e integração com o VirtualDataGrid."/>
</ElicitationsGroup>

```
