import type { WeightUnit } from 'shared';

interface SectionToggleProps {
  showSections: boolean;
  displayWeightUnit: WeightUnit;
  onToggleSections: (show: boolean) => void;
  onChangeWeightUnit: (unit: WeightUnit) => void;
}

export function SectionToggle({
  showSections,
  displayWeightUnit,
  onToggleSections,
  onChangeWeightUnit,
}: SectionToggleProps) {
  return (
    <div className="flex items-center gap-3">
      {/* Show/hide sections toggle */}
      <button
        onClick={() => onToggleSections(!showSections)}
        className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
          showSections
            ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400'
            : 'bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400'
        }`}
      >
        {showSections ? 'Grouped' : 'Flat'}
      </button>

      {/* Weight unit pill switcher */}
      <div className="flex rounded-lg border border-gray-300 dark:border-gray-700 overflow-hidden">
        <button
          onClick={() => displayWeightUnit !== 'g' && onChangeWeightUnit('g')}
          className={`px-2.5 py-1 text-xs font-medium transition-colors ${
            displayWeightUnit === 'g'
              ? 'bg-emerald-500 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
          }`}
        >
          g
        </button>
        <button
          onClick={() => displayWeightUnit !== 'lb' && onChangeWeightUnit('lb')}
          className={`px-2.5 py-1 text-xs font-medium transition-colors ${
            displayWeightUnit === 'lb'
              ? 'bg-emerald-500 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
          }`}
        >
          lb
        </button>
      </div>
    </div>
  );
}
