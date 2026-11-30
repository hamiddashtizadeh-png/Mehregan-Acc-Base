import { useState, useCallback, useRef } from 'react';

export interface ColumnWidthConfig {
  [key: string]: number;
}

export interface UseColumnResizableOptions {
  storageKey?: string;
  minWidth?: number;
  maxWidth?: number;
}

export function useColumnResizable(
  initialWidths: ColumnWidthConfig,
  options?: UseColumnResizableOptions
) {
  const minW = options?.minWidth ?? 60;
  const maxW = options?.maxWidth ?? 600;
  const storageKey = options?.storageKey;

  const [columnWidths, setColumnWidths] = useState<ColumnWidthConfig>(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return { ...initialWidths, ...parsed };
          }
        }
      } catch {
        // ignore invalid stored config
      }
    }
    return initialWidths;
  });

  const isResizingRef = useRef<boolean>(false);
  const activeColRef = useRef<string | null>(null);
  const startXRef = useRef<number>(0);
  const startWidthRef = useRef<number>(0);

  const persistWidths = useCallback(
    (next: ColumnWidthConfig) => {
      if (storageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
      }
    },
    [storageKey]
  );

  const updateWidths = useCallback(
    (updater: ColumnWidthConfig | ((prev: ColumnWidthConfig) => ColumnWidthConfig)) => {
      setColumnWidths((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        persistWidths(next);
        return next;
      });
    },
    [persistWidths]
  );

  const resetWidths = useCallback(() => {
    setColumnWidths(initialWidths);
    persistWidths(initialWidths);
  }, [initialWidths, persistWidths]);

  const startResizing = useCallback(
    (e: React.MouseEvent, colKey: string) => {
      e.preventDefault();
      e.stopPropagation();

      isResizingRef.current = true;
      activeColRef.current = colKey;
      startXRef.current = e.clientX;
      startWidthRef.current = columnWidths[colKey] || 120;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        if (!isResizingRef.current || !activeColRef.current) return;

        // In RTL layouts: dragging mouse to the left increases width, to the right decreases width
        const deltaX = startXRef.current - moveEvent.clientX;
        const newWidth = Math.max(minW, Math.min(maxW, startWidthRef.current + deltaX));

        updateWidths((prev) => ({
          ...prev,
          [activeColRef.current as string]: newWidth,
        }));
      };

      const handleMouseUp = () => {
        isResizingRef.current = false;
        activeColRef.current = null;
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    },
    [columnWidths, minW, maxW, updateWidths]
  );

  return { columnWidths, startResizing, setColumnWidths: updateWidths, resetWidths };
}
