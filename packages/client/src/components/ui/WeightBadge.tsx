import type { WeightUnit } from 'shared';
import { formatWeight } from 'shared';

interface WeightBadgeProps {
  weight: number | null | undefined;
  weightUnit: WeightUnit | null | undefined;
  className?: string;
}

export function WeightBadge({ weight, weightUnit, className = '' }: WeightBadgeProps) {
  if (weight == null || weightUnit == null) {
    return (
      <span className={`text-gray-400 dark:text-gray-500 ${className}`}>
        —
      </span>
    );
  }

  return (
    <span className={`text-gray-600 dark:text-gray-400 ${className}`}>
      {formatWeight(weight, weightUnit)}
    </span>
  );
}
