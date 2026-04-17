import { formatWeight } from 'shared';
import type { WeightUnit } from 'shared';

interface ListWeightSummaryProps {
  totalWeight: number | null | undefined;
  displayWeightUnit: WeightUnit;
  packedCount: number;
  totalCount: number;
}

export function ListWeightSummary({ totalWeight, displayWeightUnit, packedCount, totalCount }: ListWeightSummaryProps) {
  return (
    <div className="flex items-center gap-4 text-sm">
      {totalWeight != null && (
        <span className="text-gray-600 dark:text-gray-400">
          {formatWeight(totalWeight, displayWeightUnit)}
        </span>
      )}
      <span className="text-gray-500 dark:text-gray-400">
        {totalCount} {totalCount === 1 ? 'item' : 'items'}
      </span>
      {totalCount > 0 && (
        <span className="text-gray-500 dark:text-gray-400">
          {packedCount}/{totalCount} packed
        </span>
      )}
    </div>
  );
}
