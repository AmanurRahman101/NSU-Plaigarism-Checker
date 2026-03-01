import { motion } from "framer-motion";

// ── Stat bar skeleton (matches Dashboard compact stats bar) ──────
export function SkeletonStatBar() {
  return (
    <div className="glass rounded-xl px-3 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-1.5 sm:gap-2">
          <div className="skeleton w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex-shrink-0" />
          <div className="space-y-1">
            <div className="skeleton w-7 h-4 rounded" />
            <div className="skeleton w-14 h-2.5 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Recent-check row skeleton ────────────────────────────────────
export function SkeletonHistoryRow({ delay = 0 }: { delay?: number }) {
  return (
    <motion.div
      className="p-3 sm:p-4 flex items-center justify-between"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay }}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="skeleton w-9 h-9 rounded-lg flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-3.5 w-2/3 rounded" />
          <div className="skeleton h-2.5 w-1/3 rounded" />
        </div>
      </div>
      <div className="flex items-center gap-3 ml-3">
        <div className="space-y-1.5 text-right">
          <div className="skeleton h-4 w-10 rounded" />
          <div className="skeleton h-2.5 w-14 rounded" />
        </div>
        <div className="skeleton w-7 h-7 rounded-lg" />
      </div>
    </motion.div>
  );
}

// ── History page card skeleton ────────────────────────────────────
export function SkeletonHistoryCard({ delay = 0 }: { delay?: number }) {
  return (
    <motion.div
      className="glass rounded-2xl p-4 flex items-center gap-4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
    >
      <div className="skeleton w-11 h-11 rounded-xl flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="skeleton h-4 w-3/4 rounded" />
        <div className="skeleton h-3 w-1/3 rounded" />
      </div>
      <div className="flex items-center gap-3">
        <div className="skeleton w-16 h-6 rounded-full" />
        <div className="skeleton w-8 h-8 rounded-xl" />
      </div>
    </motion.div>
  );
}

// ── Stat card skeleton (History page 2×2 grid) ───────────────────
export function SkeletonStatCard({ delay = 0 }: { delay?: number }) {
  return (
    <motion.div
      className="glass rounded-2xl p-4 space-y-2"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay }}
    >
      <div className="skeleton h-7 w-12 rounded" />
      <div className="skeleton h-3 w-20 rounded" />
    </motion.div>
  );
}
