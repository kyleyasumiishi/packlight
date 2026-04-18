import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ListItem, WeightUnit } from 'shared';
import { useItemWeight } from '../../hooks/useWeightDisplay.js';

interface ListItemRowProps {
  listItem: ListItem;
  displayWeightUnit: WeightUnit;
  onTogglePacked: (listItemId: number) => void;
  onUpdateQuantity: (listItemId: number, quantity: number) => void;
  onRemove: (listItemId: number) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLButtonElement>;
  isDragging?: boolean;
  dragDisabled?: boolean;
}

export function ListItemRow({
  listItem,
  displayWeightUnit,
  onTogglePacked,
  onUpdateQuantity,
  onRemove,
  dragHandleProps,
  isDragging,
  dragDisabled,
}: ListItemRowProps) {
  const navigate = useNavigate();
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { item } = listItem;

  const weight = useItemWeight(
    item.weight,
    item.weightUnit,
    listItem.quantity,
    displayWeightUnit,
  );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    }
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showMenu]);

  const packed = listItem.isPacked;

  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 border-b border-gray-100 dark:border-gray-800 last:border-b-0 ${
        isDragging ? 'opacity-60' : ''
      } ${packed ? 'opacity-60' : ''}`}
    >
      {/* Drag handle */}
      <button
        {...(dragDisabled ? {} : dragHandleProps)}
        className={`flex-shrink-0 touch-none ${
          dragDisabled
            ? 'text-gray-200 dark:text-gray-700 cursor-default'
            : 'cursor-grab active:cursor-grabbing text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'
        }`}
        aria-label="Drag to reorder item"
        tabIndex={dragDisabled ? -1 : 0}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
          <circle cx="9" cy="6" r="1.5" />
          <circle cx="15" cy="6" r="1.5" />
          <circle cx="9" cy="12" r="1.5" />
          <circle cx="15" cy="12" r="1.5" />
          <circle cx="9" cy="18" r="1.5" />
          <circle cx="15" cy="18" r="1.5" />
        </svg>
      </button>

      {/* Packed checkbox */}
      <input
        type="checkbox"
        checked={packed}
        onChange={() => onTogglePacked(listItem.id)}
        className="h-4 w-4 flex-shrink-0 rounded border-gray-300 dark:border-gray-600 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
        aria-label={`Mark ${item.name} as ${packed ? 'unpacked' : 'packed'}`}
      />

      {/* Photo thumbnail */}
      {item.photoUrl && (
        <img
          src={item.photoUrl}
          alt={item.name}
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
          className="h-8 w-8 flex-shrink-0 rounded object-cover"
        />
      )}

      {/* Name */}
      <span
        className={`flex-1 min-w-0 text-sm truncate ${
          packed
            ? 'line-through text-gray-500 dark:text-gray-500'
            : 'text-gray-900 dark:text-white'
        }`}
      >
        {item.name}
      </span>

      {/* Quantity stepper */}
      <div className="flex items-center gap-1 flex-shrink-0">
        <button
          onClick={() => {
            if (listItem.quantity > 1) {
              onUpdateQuantity(listItem.id, listItem.quantity - 1);
            }
          }}
          disabled={listItem.quantity <= 1}
          className="w-6 h-6 flex items-center justify-center rounded text-xs font-medium border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:cursor-default transition-colors"
          aria-label="Decrease quantity"
        >
          −
        </button>
        <span className="w-6 text-center text-xs text-gray-600 dark:text-gray-400 tabular-nums">
          {listItem.quantity}
        </span>
        <button
          onClick={() => {
            if (listItem.quantity < 99) {
              onUpdateQuantity(listItem.id, listItem.quantity + 1);
            }
          }}
          disabled={listItem.quantity >= 99}
          className="w-6 h-6 flex items-center justify-center rounded text-xs font-medium border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:cursor-default transition-colors"
          aria-label="Increase quantity"
        >
          +
        </button>
      </div>

      {/* Weight */}
      <span className="text-xs text-gray-500 dark:text-gray-400 flex-shrink-0 w-16 text-right tabular-nums">
        {weight.formatted}
      </span>

      {/* ⋮ menu */}
      <div className="relative flex-shrink-0" ref={menuRef}>
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="p-1 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          aria-label="Item actions"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="6" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="12" cy="18" r="2" />
          </svg>
        </button>

        {showMenu && (
          <div className="absolute right-0 top-full mt-1 w-40 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-10 overflow-hidden">
            <button
              onClick={() => {
                setShowMenu(false);
                navigate(`/items/${listItem.itemId}`);
              }}
              className="w-full text-left px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              Edit item
            </button>
            <button
              onClick={() => {
                setShowMenu(false);
                onRemove(listItem.id);
              }}
              className="w-full text-left px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
            >
              Remove from list
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
