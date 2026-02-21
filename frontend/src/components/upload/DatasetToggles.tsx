import { motion } from "framer-motion";
import { Database, FolderHeart } from "lucide-react";

interface Props {
  checkAdmin: boolean;
  checkPrivate: boolean;
  onToggleAdmin: (v: boolean) => void;
  onTogglePrivate: (v: boolean) => void;
}

const ToggleCard = ({
  checked,
  onChange,
  icon: Icon,
  title,
  description,
  color,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  icon: React.ElementType;
  title: string;
  description: string;
  color: string;
}) => {
  const theme =
    color === "blue"
      ? {
          borderChecked: "border-blue-500",
          bgChecked: "bg-blue-50/50 dark:bg-blue-900/10",
          iconChecked: "text-blue-600 dark:text-blue-400",
          boxChecked: "bg-blue-500",
        }
      : {
          borderChecked: "border-emerald-500",
          bgChecked: "bg-emerald-50/50 dark:bg-emerald-900/10",
          iconChecked: "text-emerald-600 dark:text-emerald-400",
          boxChecked: "bg-emerald-500",
        };

  return (
    <motion.button
      onClick={() => onChange(!checked)}
      className={`relative flex items-start gap-4 p-4 rounded-xl border-2 text-left transition-all duration-200 w-full ${
        checked
          ? `${theme.borderChecked} ${theme.bgChecked}`
          : "border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-800 hover:border-slate-300 dark:hover:border-white/20"
      }`}
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
    >
      {/* Checkbox */}
      <div
        className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
          checked ? `${theme.boxChecked}` : "bg-slate-200 dark:bg-zinc-700 border-2 border-slate-300 dark:border-white/10"
        }`}
      >
        {checked && (
          <motion.svg
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="w-4 h-4 text-white"
            fill="none"
            viewBox="0 0 24 24"
          >
            <path
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={3}
              d="M5 13l4 4L19 7"
            />
          </motion.svg>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <Icon className={`w-4 h-4 ${checked ? `${theme.iconChecked}` : "text-slate-400"}`} />
          <span className={`font-semibold ${checked ? "text-slate-800 dark:text-zinc-100" : "text-slate-600 dark:text-zinc-400"}`}>
            {title}
          </span>
        </div>
        <p className="text-sm text-slate-500 dark:text-zinc-500 mt-1">
          {description}
        </p>
      </div>
    </motion.button>
  );
};

export default function DatasetToggles({
  checkAdmin,
  checkPrivate,
  onToggleAdmin,
  onTogglePrivate,
}: Props) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-slate-700 dark:text-zinc-300 mb-3">
        Select datasets to check against:
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <ToggleCard
          checked={checkAdmin}
          onChange={onToggleAdmin}
          icon={Database}
          title="Admin Global Dataset"
          description="Reference papers uploaded by administrators"
          color="blue"
        />
        <ToggleCard
          checked={checkPrivate}
          onChange={onTogglePrivate}
          icon={FolderHeart}
          title="My Private Dataset"
          description="Your personal reference collection"
          color="emerald"
        />
      </div>
    </div>
  );
}
