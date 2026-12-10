import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { VirtualDataGrid } from "./VirtualDataGrid";
import { ColumnDef, MetricItem } from "./types";

describe("VirtualDataGrid Performance & DOM Recycling", () => {
  const columns: ColumnDef<MetricItem>[] = [
    { key: "id", header: "Session ID", width: 120 },
    { key: "bitrate", header: "Bitrate (kbps)", width: 150 },
    { key: "bufferHealth", header: "Buffer Health", width: 150 },
  ];

  // Generate 10,000 records to stress-test rendering
  const largeDataset: MetricItem[] = Array.from({ length: 10000 }, (_, i) => ({
    id: `sess-${i}`,
    bitrate: 4500 + (i % 500),
    bufferHealth: `${(98 + (i % 2)).toFixed(1)}%`,
  }));

  it("should render only the visible subset of DOM nodes for 10,000 items", () => {
    const rowHeight = 40;
    const height = 400; // 400 / 40 = 10 visible rows + overscan
    const overscan = 5;

    render(
      <VirtualDataGrid
        data={largeDataset}
        columns={columns}
        rowHeight={rowHeight}
        height={height}
        overscan={overscan}
      />,
    );

    // All active rows in the DOM (excluding header)
    const domRows = screen.getAllByRole("row").slice(1);

    // Expected visible window: ~10 rows + (5 overscan above + 5 below) = max ~20 nodes
    expect(domRows.length).toBeLessThanOrEqual(25);
    expect(domRows.length).toBeGreaterThan(0);

    // The first visible item should be present
    expect(screen.getByText("sess-0")).toBeDefined();
    // Item 5000 should NOT exist in the initial DOM (saving memory)
    expect(screen.queryByText("sess-5000")).toBeNull();
  });
});
