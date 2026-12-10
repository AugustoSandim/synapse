import { BenchmarkHarness, type BenchVariant } from "./BenchmarkHarness";
import type { DatasetSize, FaultRate } from "@synapse/bench-sdui/generator";

const VALID_SIZES: DatasetSize[] = [50, 500, 2000];
const VALID_FAULTS: FaultRate[] = [0, 0.05, 0.2];
const VALID_VARIANTS: BenchVariant[] = ["baseline", "zod", "boundary", "full"];

export default async function BenchmarkPage({
  searchParams,
}: {
  searchParams: Promise<{
    size?: string;
    faultRate?: string;
    variant?: string;
  }>;
}) {
  const params = await searchParams;

  const parsedSize = Number(params.size) as DatasetSize;
  const parsedFault = Number(params.faultRate) as FaultRate;
  const parsedVariant = params.variant as BenchVariant;

  const size: DatasetSize = VALID_SIZES.includes(parsedSize) ? parsedSize : 50;
  const faultRate: FaultRate = VALID_FAULTS.includes(parsedFault)
    ? parsedFault
    : 0;
  const variant: BenchVariant = VALID_VARIANTS.includes(parsedVariant)
    ? parsedVariant
    : "full";

  return (
    <BenchmarkHarness size={size} faultRate={faultRate} variant={variant} />
  );
}
