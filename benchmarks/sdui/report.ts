import type { DatasetSize, FaultRate } from "./generator.ts";
import type { SummaryStats } from "./stats.ts";

export type BenchVariant = "baseline" | "zod" | "boundary" | "full";

export interface ScenarioBudget {
  applicable: boolean;
  pass: boolean;
  reasons: string[];
}

export interface ScenarioSummary {
  size: DatasetSize;
  faultRate: FaultRate;
  variant: BenchVariant;
  parseMs: SummaryStats;
  mountMs: SummaryStats;
  totalMs: SummaryStats;
  heapMB: SummaryStats;
  heapDeltaMB?: SummaryStats;
  heapOverBaselinePct?: number;
  survivalRatePct: number;
  budget?: ScenarioBudget;
}

const LATENCY_BUDGET_MS: Record<50 | 500, number> = {
  50: 16,
  500: 50,
};

const HEAP_OVERHEAD_MAX_PCT = 20;

export function isGoNoGoScenario(summary: ScenarioSummary): boolean {
  return summary.faultRate === 0 && summary.variant === "full";
}

export function evaluateBudget(summary: ScenarioSummary): ScenarioBudget {
  if (!isGoNoGoScenario(summary)) {
    return {
      applicable: false,
      pass: true,
      reasons: [],
    };
  }

  if (summary.size === 2000) {
    return {
      applicable: false,
      pass: true,
      reasons: ["Size 2000 is stress-only (no REQ-07 latency budget)"],
    };
  }

  const reasons: string[] = [];
  const latencyLimit = LATENCY_BUDGET_MS[summary.size];

  if (summary.totalMs.median > latencyLimit) {
    reasons.push(
      `totalMs median ${summary.totalMs.median}ms exceeds ${latencyLimit}ms budget`,
    );
  }

  const heapPct = summary.heapOverBaselinePct ?? 0;
  if (heapPct > HEAP_OVERHEAD_MAX_PCT) {
    reasons.push(
      `heap overhead ${heapPct}% exceeds ${HEAP_OVERHEAD_MAX_PCT}% vs baseline`,
    );
  }

  return {
    applicable: true,
    pass: reasons.length === 0,
    reasons,
  };
}

/**
 * Attach heap delta vs baseline (same size + faultRate) and REQ-07 budget fields.
 */
export function enrichScenarioSummaries(
  summaries: ScenarioSummary[],
): ScenarioSummary[] {
  const baselineMedianByGroup = new Map<string, number>();

  for (const summary of summaries) {
    if (summary.variant !== "baseline") continue;
    baselineMedianByGroup.set(
      `${summary.size}:${summary.faultRate}`,
      summary.heapMB.median,
    );
  }

  const enriched = summaries.map((summary) => {
    const baselineMedian = baselineMedianByGroup.get(
      `${summary.size}:${summary.faultRate}`,
    );

    let heapDeltaMB: SummaryStats | undefined;
    let heapOverBaselinePct: number | undefined;

    if (baselineMedian !== undefined) {
      const deltaMedian = Number(
        (summary.heapMB.median - baselineMedian).toFixed(2),
      );
      heapDeltaMB = {
        ...summary.heapMB,
        median: deltaMedian,
        mean: Number((summary.heapMB.mean - baselineMedian).toFixed(2)),
        min: Number((summary.heapMB.min - baselineMedian).toFixed(2)),
        max: Number((summary.heapMB.max - baselineMedian).toFixed(2)),
      };
      heapOverBaselinePct =
        baselineMedian === 0
          ? 0
          : Number(
              (
                ((summary.heapMB.median - baselineMedian) / baselineMedian) *
                100
              ).toFixed(2),
            );
    }

    const withHeap: ScenarioSummary = {
      ...summary,
      heapDeltaMB,
      heapOverBaselinePct,
    };

    return {
      ...withHeap,
      budget: evaluateBudget(withHeap),
    };
  });

  return enriched;
}

export function collectGoNoGoFailures(
  summaries: ScenarioSummary[],
): ScenarioSummary[] {
  return summaries.filter(
    (s) => s.budget?.applicable === true && s.budget.pass === false,
  );
}

export function buildMarkdownReport(
  results: ScenarioSummary[],
  meta: {
    measuredRuns: number;
    warmupRuns: number;
    cpuThrottleRate: number;
    generatedAt?: string;
  },
): string {
  const failures = collectGoNoGoFailures(results);
  const generatedAt = meta.generatedAt ?? new Date().toISOString();

  const lines: string[] = [
    "# RFC-001 SDUI Benchmark Results",
    "",
  ];

  if (failures.length > 0) {
    lines.push(
      "> **REQ-07 GO/NO-GO: FAILED** — One or more mandatory scenarios breached latency or heap budgets.",
      "",
    );
  } else {
    const hasApplicable = results.some((r) => r.budget?.applicable);
    if (hasApplicable) {
      lines.push("> **REQ-07 GO/NO-GO: PASSED**", "");
    }
  }

  lines.push(
    `- **Date:** ${generatedAt}`,
    `- **CPU Throttling:** ${meta.cpuThrottleRate}x`,
    `- **Runs per Scenario:** ${meta.measuredRuns} (after ${meta.warmupRuns} warm-ups)`,
    "",
    "| Size | Fault Rate | Variant | Parse Median (ms) | Mount Median (ms) | Total Median (ms) | Total StdDev (ms) | Total p95 (ms) | Total p99 (ms) | Heap Median (MB) | Heap StdDev (MB) | Heap Δ vs Baseline (MB) | Heap % over Baseline | REQ-07 | Survival Rate |",
    "| ---: | ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: | ---: |",
  );

  for (const r of results) {
    const heapDelta =
      r.heapDeltaMB !== undefined ? r.heapDeltaMB.median : "—";
    const heapPct =
      r.heapOverBaselinePct !== undefined
        ? `${r.heapOverBaselinePct}%`
        : "—";
    let req07 = "—";
    if (r.budget?.applicable) {
      req07 = r.budget.pass ? "PASS" : "FAIL";
    } else if (r.budget && !r.budget.applicable && r.size === 2000) {
      req07 = "stress";
    }

    lines.push(
      `| ${r.size} | ${r.faultRate * 100}% | \`${r.variant}\` | ${r.parseMs.median} | ${r.mountMs.median} | ${r.totalMs.median} | ${r.totalMs.stdDev} | ${r.totalMs.p95} | ${r.totalMs.p99} | ${r.heapMB.median} | ${r.heapMB.stdDev} | ${heapDelta} | ${heapPct} | ${req07} | ${r.survivalRatePct}% |`,
    );
  }

  if (failures.length > 0) {
    lines.push("", "## REQ-07 failure summary", "");
    for (const f of failures) {
      lines.push(
        `- **size=${f.size} fault=0% variant=full:** ${f.budget!.reasons.join("; ")}`,
      );
    }
    lines.push("");
  }

  return lines.join("\n") + "\n";
}