/**
 * Re-enrich committed benchmark JSON with heap deltas and REQ-07 budgets
 * without re-running Playwright.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildMarkdownReport,
  collectGoNoGoFailures,
  enrichScenarioSummaries,
  type ScenarioSummary,
} from "./report.ts";

const RESULTS_DIR = join(import.meta.dirname, "results");
const JSON_PATH = join(RESULTS_DIR, "sdui-benchmark.json");
const MD_PATH = join(RESULTS_DIR, "sdui-benchmark.md");

const raw = JSON.parse(readFileSync(JSON_PATH, "utf8")) as ScenarioSummary[];

const stripped: ScenarioSummary[] = raw.map(
  ({ heapDeltaMB: _d, heapOverBaselinePct: _p, budget: _b, ...rest }) => rest,
);

const enriched = enrichScenarioSummaries(stripped);
const failures = collectGoNoGoFailures(enriched);

writeFileSync(JSON_PATH, JSON.stringify(enriched, null, 2));

const md = buildMarkdownReport(enriched, {
  measuredRuns: 30,
  warmupRuns: 5,
  cpuThrottleRate: 4,
  generatedAt: "2026-12-10T01:57:34.990Z",
});

writeFileSync(MD_PATH, md);

console.log(`Updated ${JSON_PATH} and ${MD_PATH}`);
if (failures.length > 0) {
  console.log(`REQ-07 failures: ${failures.length}`);
  for (const f of failures) {
    console.log(
      `  - size=${f.size}: ${f.budget!.reasons.join("; ")}`,
    );
  }
} else {
  console.log("REQ-07: all applicable scenarios passed");
}