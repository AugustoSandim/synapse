import React, { ReactNode } from "react";
import { useVirtualizer } from "./useVirtualizer";
import styles from "./VirtualDataGrid.module.css";
import { VirtualDataGridProps } from "./types";

export function VirtualDataGrid<T>({
  id,
  data,
  columns,
  rowHeight = 40,
  height = 400,
  overscan = 6,
  ariaLabel = "Tabela de Dados Virtualizada",
}: VirtualDataGridProps<T>) {
  const { totalHeight, virtualItems, onScroll } = useVirtualizer({
    totalCount: data.length,
    itemHeight: rowHeight,
    containerHeight: height,
    overscan,
  });

  return (
    <div
      id={id}
      className={styles.viewport}
      style={{ height }}
      onScroll={onScroll}
      role="grid"
      aria-label={ariaLabel}
      aria-rowcount={data.length}
      tabIndex={0}
    >
      {/* Cabeçalho Fixo */}
      <div className={styles.header} role="row">
        {columns.map((col) => (
          <div
            key={col.key}
            className={styles.headerCell}
            style={{ width: col.width, minWidth: col.width }}
            role="columnheader"
          >
            {col.header}
          </div>
        ))}
      </div>

      {/* Espaço Fantasma com nós reciclados */}
      <div className={styles.scrollPhantom} style={{ height: totalHeight }}>
        {virtualItems.map((virtualItem) => {
          const item = data[virtualItem.index];
          if (!item) return null;

          return (
            <div
              key={virtualItem.index}
              className={styles.row}
              role="row"
              aria-rowindex={virtualItem.index + 1}
              style={{
                height: rowHeight,
                transform: `translateY(${virtualItem.offsetTop}px)`,
              }}
            >
              {columns.map((col) => (
                <div
                  key={col.key}
                  className={styles.cell}
                  style={{ width: col.width, minWidth: col.width }}
                  role="gridcell"
                >
                  {col.render
                    ? col.render(item, virtualItem.index)
                    : ((item as Record<string, any>)[col.key] ?? "—")}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
