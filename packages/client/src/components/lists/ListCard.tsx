import { Link } from 'react-router-dom';
import type { PackingList } from 'shared';
import { formatWeight } from 'shared';

interface ListCardProps {
  list: PackingList;
  tripId: string;
  dragHandleProps?: React.HTMLAttributes<HTMLButtonElement>;
  isDragging?: boolean;
}

export function ListCard({ list, tripId, dragHandleProps, isDragging }: ListCardProps) {
  const packed = list.packedCount ?? 0;
  const total = list.totalCount ?? 0;
  const progressPct = total > 0 ? Math.round((packed / total) * 100) : 0;

  return (
    <div
      className={`flex items-center gap-3 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 p-4 hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors ${
        isDragging ? 'opacity-60 shadow-lg' : ''
      }`}
    >
      {/* Drag handle */}
      <button
        {...dragHandleProps}
        className="flex-shrink-0 cursor-grab active:cursor-grabbing text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 touch-none"
        aria-label="Drag to reorder"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
          <circle cx="9" cy="6" r="1.5" />
          <circle cx="15" cy="6" r="1.5" />
          <circle cx="9" cy="12" r="1.5" />
          <circle cx="15" cy="12" r="1.5" />
          <circle cx="9" cy="18" r="1.5" />
          <circle cx="15" cy="18" r="1.5" />
        </svg>
      </button>

      {/* Clickable content */}
      <Link
        to={`/trips/${tripId}/lists/${list.id}`}
        className="flex-1 min-w-0"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-medium text-gray-900 dark:text-white truncate">
            {list.name}
          </h3>
          {list.totalWeight != null && (
            <span className="flex-shrink-0 text-sm text-gray-500 dark:text-gray-400">
              {formatWeight(list.totalWeight, list.displayWeightUnit)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 mt-1.5">
          {/* Item count */}
          <span className="text-xs text-gray-400 dark:text-gray-500">
            {total} {total === 1 ? 'item' : 'items'}
          </span>

          {/* Packed progress */}
          {total > 0 && (
            <div className="flex items-center gap-2 flex-1">
              <div className="flex-1 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0">
                {packed}/{total}
              </span>
            </div>
          )}
        </div>
      </Link>
    </div>
  );
}
