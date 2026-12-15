import { ReactNode } from "react";

export interface UseVirtualizerOptions {
  totalCount: number;
  itemHeight: number;
  overscan?: number;
  containerHeight: number;
}

export interface VirtualItem {
  index: number;
  offsetTop: number;
}

export interface ColumnDef<T> {
  key: string;
  header: string;
  width: number | string;
  render?: (item: T, index: number) => ReactNode;
}

export interface VirtualDataGridProps<T> {
  id?: string;
  data: T[];
  columns: ColumnDef<T>[];
  rowHeight?: number;
  height?: number;
  overscan?: number;
  ariaLabel?: string;
}

export interface MetricItem {
  id: string;
  bitrate: number;
  bufferHealth: string;
}
