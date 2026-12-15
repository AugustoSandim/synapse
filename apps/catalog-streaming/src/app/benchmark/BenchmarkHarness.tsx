"use client";

import {
  DatasetSize,
  FaultRate,
  generateSDUITree,
  type BenchSDUINode,
} from "@synapse/bench-sdui/generator";
import { NodeErrorBoundary, SDUIScreenSchema } from "@synapse/sdui-engine";
import React, {
  Component,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

export type BenchVariant = "baseline" | "zod" | "boundary" | "full";

export interface BenchResultPayload {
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

/**
 * Componente leve usado no benchmark.
 * Dispara uma exceção controlada quando simulateCrash === true.
 */

function BenchNodeView({
  node,
  children,
}: {
  node: BenchSDUINode;
  children?: React.ReactNode;
}) {
  if (node.props.simulateCrash === true) {
    throw new Error(`Simulated render crash at ${node.id}`);
  }

  return (
    <div data-bench-node="healthy" data-node-type={node.type}>
      <span>{String(node.props.title || node.id)}</span>
      {children}
    </div>
  );
}

/**
 * Renderizador recursivo com flag para ligar/desligar NodeErrorBoundary por nó.
 */

function RecursiveBenchTree({
  node,
  withBoundary,
}: {
  node: BenchSDUINode;
  withBoundary: boolean;
}) {
  const renderedChildren = node.children?.map((child) => (
    <RecursiveBenchTree
      key={child.id}
      node={child}
      withBoundary={withBoundary}
    />
  ));

  const content = <BenchNodeView node={node}>{renderedChildren}</BenchNodeView>;

  if (!withBoundary) {
    return content;
  }

  return (
    <NodeErrorBoundary
      key={`${node.id}-${JSON.stringify(node.props)}`}
      nodeId={node.id}
      nodeType={node.type}
    >
      {content}
    </NodeErrorBoundary>
  );
}

/**
 * Captura o White Screen of Death (WSoD) nas variantes sem NodeErrorBoundary
 * para que o Playwright consiga registrar survivalRate = 0% sem travar.
 */

class RootCrashDetector extends Component<
  { onCrash: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onCrash();
  }

  render() {
    if (this.state.hasError) {
      return <div data-bench-wsod="true">Full Screen Crash (WSoD)</div>;
    }
    return this.props.children;
  }
}

export function BenchmarkRunner({
  size,
  faultRate,
  variant,
}: {
  size: DatasetSize;
  faultRate: FaultRate;
  variant: BenchVariant;
}) {
  // 1. Gera o dataset determinístico FORA do cronômetro
  const dataset = useMemo(
    () => generateSDUITree({ targetNodes: size, faultRate, seed: 42 }),
    [size, faultRate],
  );

  const useZod = variant === "zod" || variant === "full";
  const useBoundary = variant === "boundary" || variant === "full";

  // 2. Cronometra o parse do Zod (se ativo na variante)
  const parseMs = useMemo(() => {
    if (!useZod) return 0;
    const t0 = performance.now();
    const payload = {
      screen: dataset.screen.screenId,
      version: dataset.screen.version,
      root: dataset.screen.root,
    };
    SDUIScreenSchema.safeParse(payload);
    return performance.now() - t0;
  }, [dataset.screen, useZod]);

  // 3. Marca o início do mount do React
  const mountStartRef = useRef<number>(performance.now());
  const crashedRef = useRef<boolean>(false);

  const publishMetrics = (crashed: boolean) => {
    const mountMs = performance.now() - mountStartRef.current;
    const renderedHealthyNodes = crashed
      ? 0
      : document.querySelectorAll('[data-bench-node="healthy"]').length;

    const survivalRate =
      dataset.meta.healthyNodes > 0
        ? Number(
            ((renderedHealthyNodes / dataset.meta.healthyNodes) * 100).toFixed(
              2,
            ),
          )
        : 100;

    window.__SYNAPSE_BENCH__ = {
      variant,
      totalNodes: dataset.meta.totalNodes,
      faultyNodes: dataset.meta.faultyNodes,
      healthyNodes: dataset.meta.healthyNodes,
      parseMs: Number(parseMs.toFixed(3)),
      mountMs: Number(mountMs.toFixed(3)),
      totalMs: Number((parseMs + mountMs).toFixed(3)),
      renderedHealthyNodes,
      survivalRate,
      crashed,
    };
  };

  useLayoutEffect(() => {
    if (!crashedRef.current) {
      publishMetrics(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main>
      <RootCrashDetector
        onCrash={() => {
          crashedRef.current = true;
          publishMetrics(true);
        }}
      >
        <RecursiveBenchTree
          node={dataset.screen.root}
          withBoundary={useBoundary}
        />
      </RootCrashDetector>
    </main>
  );
}

export function BenchmarkHarness({
  size,
  faultRate,
  variant,
}: {
  size: DatasetSize;
  faultRate: FaultRate;
  variant: BenchVariant;
}) {
  const [isClient, setIsClient] = React.useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return null;
  }

  return (
    <BenchmarkRunner size={size} faultRate={faultRate} variant={variant} />
  );
}
