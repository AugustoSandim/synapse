import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import type { DatasetSize, FaultRate } from "./generator.ts";
import { computeStats, type SummaryStats } from "./stats.ts";

type BenchVariant = "baseline" | "zod" | "boundary" | "full";

interface BenchResultPayload {
  variant: BenchVariant;
  totalNodes: number;
  faultyNodes: number;
  healthyNodes: number;
  parseMs: number;
  mountMs: number;
  totalMs: number;
  renderedHealthyNodes: number;
  survivalRate: number;
  crashed: boolean;
}

declare global {
  interface Window {
    __SYNAPSE_BENCH__?: BenchResultPayload;
  }
}

interface ScenarioSummary {
  size: DatasetSize;
  faultRate: FaultRate;
  variant: BenchVariant;
  parseMs: SummaryStats;
  mountMs: SummaryStats;
  totalMs: SummaryStats;
  heapMB: SummaryStats;
  survivalRatePct: number;
}

const BASE_URL = process.env.BENCH_URL ?? "http://localhost:3000/benchmark";
const WARMUP_RUNS = Number(process.env.BENCH_WARMUP ?? 5);
const MEASURED_RUNS = Number(process.env.BENCH_RUNS ?? 30);
const CPU_THROTTLE_RATE = Number(process.env.BENCH_THROTTLE ?? 4);

const SIZES: DatasetSize[] = [50, 500, 2000];
const FAULT_RATES: FaultRate[] = [0, 0.05, 0.2];
const VARIANTS: BenchVariant[] = ["baseline", "zod", "boundary", "full"];

async function runSingleIteration(
  url: string,
  browser: Awaited<ReturnType<typeof chromium.launch>>,
): Promise<{ payload: BenchResultPayload; heapMB: number }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await cdp.send("Performance.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_THROTTLE_RATE });

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__SYNAPSE_BENCH__), {
    timeout: 30_000,
  });

  const payload = await page.evaluate(
    () => window.__SYNAPSE_BENCH__ as BenchResultPayload,
  );

  const { metrics } = await cdp.send("Performance.getMetrics");
  const heapBytes =
    metrics.find((m) => m.name === "JSHeapUsedSize")?.value ?? 0;
  const heapMB = Number((heapBytes / (1024 * 1024)).toFixed(2));

  await context.close();
  return { payload, heapMB };
}

function buildMarkdownReport(results: ScenarioSummary[]): string {
  const lines: string[] = [
    "# RFC-001 SDUI Benchmark Results",
    "",
    `- **Date:** ${new Date().toISOString()}`,
    `- **CPU Throttling:** ${CPU_THROTTLE_RATE}x`,
    `- **Runs per Scenario:** ${MEASURED_RUNS} (after ${WARMUP_RUNS} warm-ups)`,
    "",
    "| Size | Fault Rate | Variant | Parse Median (ms) | Mount Median (ms) | Total Median (ms) | Total p95 (ms) | Total p99 (ms) | Heap Median (MB) | Survival Rate |",
    "| ---: | ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const r of results) {
    lines.push(
      `| ${r.size} | ${r.faultRate * 100}% | \`${r.variant}\` | ${r.parseMs.median} | ${r.mountMs.median} | ${r.totalMs.median} | ${r.totalMs.p95} | ${r.totalMs.p99} | ${r.heapMB.median} | ${r.survivalRatePct}% |`,
    );
  }

  return lines.join("\n") + "\n";
}

async function main() {
  console.log(
    `Starting Synapse SDUI Benchmark (${MEASURED_RUNS} runs + ${WARMUP_RUNS} warm-ups, ${CPU_THROTTLE_RATE}x CPU throttling)...`,
  );

  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const summaries: ScenarioSummary[] = [];

  try {
    for (const size of SIZES) {
      for (const faultRate of FAULT_RATES) {
        for (const variant of VARIANTS) {
          const url = `${BASE_URL}?size=${size}&faultRate=${faultRate}&variant=${variant}`;
          console.log(
            `\n▶ Running size=${size} | fault=${faultRate * 100}% | variant=${variant}`,
          );

          // Warm-ups (descartados)
          for (let w = 0; w < WARMUP_RUNS; w++) {
            await runSingleIteration(url, browser);
          }

          const parseSamples: number[] = [];
          const mountSamples: number[] = [];
          const totalSamples: number[] = [];
          const heapSamples: number[] = [];
          let lastSurvivalRate = 0;

          for (let i = 0; i < MEASURED_RUNS; i++) {
            const { payload, heapMB } = await runSingleIteration(url, browser);
            parseSamples.push(payload.parseMs);
            mountSamples.push(payload.mountMs);
            totalSamples.push(payload.totalMs);
            heapSamples.push(heapMB);
            lastSurvivalRate = payload.survivalRate;
          }

          const summary: ScenarioSummary = {
            size,
            faultRate,
            variant,
            parseMs: computeStats(parseSamples),
            mountMs: computeStats(mountSamples),
            totalMs: computeStats(totalSamples),
            heapMB: computeStats(heapSamples),
            survivalRatePct: lastSurvivalRate,
          };

          summaries.push(summary);
          console.log(
            `  ✓ Total median: ${summary.totalMs.median}ms (p95: ${summary.totalMs.p95}ms) | Heap: ${summary.heapMB.median}MB | Survival: ${summary.survivalRatePct}%`,
          );
        }
      }
    }
  } finally {
    await browser.close();
  }

  const outDir = join(process.cwd(), "results");
  mkdirSync(outDir, { recursive: true });

  writeFileSync(
    join(outDir, "sdui-benchmark.json"),
    JSON.stringify(summaries, null, 2),
  );
  writeFileSync(
    join(outDir, "sdui-benchmark.md"),
    buildMarkdownReport(summaries),
  );

  console.log(`\nDone! Reports saved to benchmarks/sdui/results/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
