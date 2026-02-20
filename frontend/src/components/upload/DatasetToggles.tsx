interface Props {
  checkAdmin: boolean;
  checkPrivate: boolean;
  onToggleAdmin: (v: boolean) => void;
  onTogglePrivate: (v: boolean) => void;
}

export default function DatasetToggles({
  checkAdmin,
  checkPrivate,
  onToggleAdmin,
  onTogglePrivate,
}: Props) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 text-sm">
      <label className="flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={checkAdmin}
          onChange={(e) => onToggleAdmin(e.target.checked)}
          className="accent-blue-600 w-4 h-4"
        />
        <span className="text-slate-700 dark:text-slate-300">Admin Global Dataset</span>
      </label>
      <label className="flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={checkPrivate}
          onChange={(e) => onTogglePrivate(e.target.checked)}
          className="accent-blue-600 w-4 h-4"
        />
        <span className="text-slate-700 dark:text-slate-300">My Private Dataset</span>
      </label>
    </div>
  );
}
