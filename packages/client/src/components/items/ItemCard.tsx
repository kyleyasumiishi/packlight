import { Link } from 'react-router-dom';
import type { Item } from 'shared';
import { CoverImage } from '../ui/CoverImage.js';
import { WeightBadge } from '../ui/WeightBadge.js';

interface ItemCardProps {
  item: Item;
}

export function ItemCard({ item }: ItemCardProps) {
  return (
    <Link
      to={`/items/${item.id}`}
      className="block bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 overflow-hidden hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors"
    >
      <div className="flex items-start gap-3 p-4">
        {item.photoUrl ? (
          <CoverImage
            url={item.photoUrl}
            alt={item.name}
            className="w-12 h-12 rounded-lg flex-shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-gray-400 dark:text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
        )}

        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-gray-900 dark:text-white truncate">
            {item.name}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            {item.category && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                {item.category}
              </span>
            )}
            <WeightBadge weight={item.weight} weightUnit={item.weightUnit} className="text-sm" />
          </div>
        </div>
      </div>
    </Link>
  );
}
