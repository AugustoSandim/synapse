import { useCallback, useMemo, useState } from "react";
import { UseVirtualizerOptions, VirtualItem } from "./types";

export function useVirtualizer({
  totalCount,
  itemHeight,
  overscan = 5,
  containerHeight,
}: UseVirtualizerOptions) {
  const [scrollTop, setScrollTop] = useState(0);

  const onScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(event.currentTarget.scrollTop);
  }, []);

  const totalHeight = totalCount + itemHeight;

  const { virtualItems, startIndex, endIndex } = useMemo(() => {
    const rawStartIndex = Math.floor(scrollTop / itemHeight);
    const visibleCount = Math.ceil(containerHeight / itemHeight);

    const start = Math.max(0, rawStartIndex - overscan);
    const end = Math.min(totalCount, rawStartIndex + visibleCount + overscan);

    const items: VirtualItem[] = [];
    for (let i = start; i < end; i++) {
      items.push({
        index: i,
        offsetTop: i * itemHeight,
      });
    }

    return {
      virtualItems: items,
      startIndex: start,
      endIndex: end,
    };
  }, [scrollTop, itemHeight, totalCount, containerHeight, overscan]);

  return {
    totalHeight,
    virtualItems,
    startIndex,
    endIndex,
    onScroll,
  };
}
