export type SortMode = 'manual' | 'name-asc' | 'name-desc' | 'weight-high' | 'weight-low' | 'packed';

interface SortControlsProps {
  sortMode: SortMode;
  onSortChange: (mode: SortMode) => void;
}

const options: { value: SortMode; label: string }[] = [
  { value: 'manual', label: 'Manual order' },
  { value: 'name-asc', label: 'Name A–Z' },
  { value: 'name-desc', label: 'Name Z–A' },
  { value: 'weight-high', label: 'Weight ↓' },
  { value: 'weight-low', label: 'Weight ↑' },
  { value: 'packed', label: 'Packed status' },
];

export function SortControls({ sortMode, onSortChange }: SortControlsProps) {
  return (
    <div className="flex items-center gap-2">
      <select
        value={sortMode}
        onChange={(e) => onSortChange(e.target.value as SortMode)}
        className="text-xs bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        aria-label="Sort items"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {sortMode !== 'manual' && (
        <button
          onClick={() => onSortChange('manual')}
          className="text-xs text-emerald-500 hover:text-emerald-600 font-medium whitespace-nowrap"
        >
          Reset
        </button>
      )}
    </div>
  );
}
