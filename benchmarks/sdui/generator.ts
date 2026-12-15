export type FaultRate = 0 | 0.05 | 0.2;
export type DatasetSize = 50 | 500 | 2000;

export interface BenchSDUINode {
  id: string;
  type: "Section" | "HeroBanner" | "MediaCarousel" | "MediaCard";
  props: Record<string, unknown>;
  children?: BenchSDUINode[];
}

export interface BenchSDUIScreen {
  screenId: string;
  version: string;
  root: BenchSDUINode;
}

export interface GeneratedDataset {
  screen: BenchSDUIScreen;
  meta: {
    seed: number;
    targetNodes: DatasetSize;
    totalNodes: number;
    faultRate: FaultRate;
    faultyNodes: number;
    healthyNodes: number;
  };
}

/**
 * Mulberry32: PRNG deterministic and light
 * Garantie the seed always build the same sequence [0, 1]
 */

function createPRNG(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSDUITree(options: {
  targetNodes: DatasetSize;
  faultRate: FaultRate;
  seed?: number;
}): GeneratedDataset {
  const { targetNodes, faultRate, seed = 42 } = options;
  const rand = createPRNG(seed);

  let nodeCounter = 0;
  let faultyNodes = 0;

  // Quantos nós folhas precisamos após criar o root  e as seções
  const sectionCount = targetNodes === 50 ? 5 : targetNodes === 500 ? 25 : 50;
  const sections: BenchSDUINode[] = [];

  // Conta 1 para o nó root
  nodeCounter += 1;

  const remainingLeaves = targetNodes - 1 - sectionCount;
  const baseLeaves = Math.floor(remainingLeaves / sectionCount);
  const extraLeaves = remainingLeaves % sectionCount;

  for (let s = 0; s < sectionCount; s++) {
    nodeCounter += 1;
    const leavesInThisSection = baseLeaves + (s < extraLeaves ? 1 : 0);
    const children: BenchSDUINode[] = [];

    for (let l = 0; l < leavesInThisSection; l++) {
      nodeCounter += 1;
      const shouldCrash = faultRate > 0 && rand() < faultRate;
      if (shouldCrash) faultyNodes += 1;

      const isHero = s === 0 && l === 0;
      const nodeType: BenchSDUINode["type"] = isHero
        ? "HeroBanner"
        : l % 3 === 0
          ? "MediaCarousel"
          : "MediaCard";

      children.push({
        id: `node-s${s}-l${l}`,
        type: nodeType,
        props: {
          title: `Item ${s}-${l}`,
          subtitle: `Deterministic benchmark payload #${nodeCounter}`,
          imageURL: `https://cdn.synapse.local/media/${nodeCounter}.webp`,
          rating: Number((rand() * 5).toFixed(1)),
          // flag lida pelo harness de benchmark para disparar throw new Error() no render
          simulateCrash: shouldCrash,
        },
      });
    }

    sections.push({
      id: `section-${s}`,
      type: "Section",
      props: {
        title: `Catalog Row ${s + 1}`,
        layout: "horizontal",
      },
      children,
    });
  }

  const root: BenchSDUINode = {
    id: "root-screen",
    type: "Section",
    props: {
      title: "Synapse Benchmark Screen",
      layout: "vertical",
    },
    children: sections,
  };

  if (nodeCounter !== targetNodes) {
    throw new Error(
      `generateSDUITree: expected ${targetNodes} nodes, got ${nodeCounter}`,
    );
  }

  return {
    screen: {
      screenId: `bench-${targetNodes}-f${faultRate * 100}`,
      version: "1.0.0",
      root,
    },
    meta: {
      seed,
      targetNodes,
      totalNodes: nodeCounter,
      faultRate,
      faultyNodes,
      healthyNodes: nodeCounter - faultyNodes,
    },
  };
}
