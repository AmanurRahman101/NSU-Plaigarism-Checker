import { useState, useCallback, useRef } from "react";
import { motion } from "framer-motion";

interface Props {
  left: React.ReactNode;
  right: React.ReactNode;
  defaultLeftPercent?: number;
  minLeftPercent?: number;
  maxLeftPercent?: number;
}

export default function ResizableSplit({
  left,
  right,
  defaultLeftPercent = 60,
  minLeftPercent = 30,
  maxLeftPercent = 78,
}: Props) {
  const [leftPct, setLeftPct] = useState(defaultLeftPercent);
  const [dragging, setDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setDragging(true);

      const onMove = (ev: MouseEvent) => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const rawPct = ((ev.clientX - rect.left) / rect.width) * 100;
        setLeftPct(Math.min(maxLeftPercent, Math.max(minLeftPercent, rawPct)));
      };

      const onUp = () => {
        setDragging(false);
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [minLeftPercent, maxLeftPercent]
  );

  return (
    <div
      ref={containerRef}
      className="flex gap-0 min-h-[600px] h-full"
      style={{ userSelect: dragging ? "none" : "auto", cursor: dragging ? "col-resize" : "auto" }}
    >
      {/* Left pane */}
      <div
        className="overflow-hidden flex flex-col min-w-0"
        style={{ width: `${leftPct}%` }}
      >
        {left}
      </div>

      {/* Drag handle */}
      <div
        className="relative flex items-center justify-center w-4 flex-shrink-0 cursor-col-resize group z-10"
        onMouseDown={onMouseDown}
      >
        {/* Invisible wider hit area */}
        <div className="absolute inset-y-0 -left-2 -right-2" />

        <motion.div
          className="w-1 h-12 rounded-full bg-slate-200 dark:bg-zinc-700 group-hover:bg-blue-400 dark:group-hover:bg-blue-500 transition-colors duration-150"
          animate={{
            scaleY: dragging ? 1.5 : 1,
            backgroundColor: dragging ? "rgb(96 165 250)" : undefined,
          }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
        />
      </div>

      {/* Right pane */}
      <div className="overflow-hidden flex flex-col min-w-0 flex-1">
        {right}
      </div>
    </div>
  );
}
