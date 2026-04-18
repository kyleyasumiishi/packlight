import { useState, useRef, useEffect } from 'react';

interface SectionHeaderProps {
  name: string;
  itemCount: number;
  sectionWeight?: string;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onAddItemClick: () => void;
  dragHandleProps?: React.HTMLAttributes<HTMLButtonElement>;
  isDragging?: boolean;
}

export function SectionHeader({
  name,
  itemCount,
  sectionWeight,
  isCollapsed,
  onToggleCollapse,
  onRename,
  onDelete,
  onAddItemClick,
  dragHandleProps,
  isDragging,
}: SectionHeaderProps) {
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(name);
  const [showMenu, setShowMenu] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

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

  function handleRenameSubmit() {
    if (!editing) return; // Guard against double-fire (Enter triggers blur)
    const trimmed = editName.trim();
    if (trimmed && trimmed !== name) {
      onRename(trimmed);
    }
    setEditing(false);
    setEditName(trimmed || name);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleRenameSubmit();
    } else if (e.key === 'Escape') {
      setEditing(false);
      setEditName(name);
    }
  }

  return (
    <div
      className={`flex items-center gap-2 py-2 ${isDragging ? 'opacity-60' : ''}`}
    >
      {/* Drag handle */}
      <button
        {...dragHandleProps}
        className="flex-shrink-0 cursor-grab active:cursor-grabbing text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 touch-none"
        aria-label="Drag to reorder section"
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

      {/* Collapse/expand toggle */}
      {onToggleCollapse && (
        <button
          onClick={onToggleCollapse}
          className="flex-shrink-0 p-0.5 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-transform"
          aria-label={isCollapsed ? 'Expand section' : 'Collapse section'}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 transition-transform duration-200 ${isCollapsed ? '' : 'rotate-90'}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}

      {/* Section name (editable inline) */}
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          onBlur={handleRenameSubmit}
          onKeyDown={handleKeyDown}
          className="flex-1 px-2 py-1 text-sm font-semibold bg-white dark:bg-gray-800 border border-emerald-500 rounded text-gray-900 dark:text-white focus:outline-none"
        />
      ) : (
        <h3 className="flex-1 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
          {name}
        </h3>
      )}

      {/* Item count */}
      <span className="text-xs text-gray-400 dark:text-gray-500">
        {itemCount} {itemCount === 1 ? 'item' : 'items'}
      </span>

      {/* Section weight subtotal */}
      {sectionWeight && sectionWeight !== '—' && (
        <span className="text-xs text-gray-400 dark:text-gray-500 tabular-nums">
          {sectionWeight}
        </span>
      )}

      {/* + Add item button */}
      <button
        onClick={onAddItemClick}
        className="p-1 text-emerald-500 hover:text-emerald-600 transition-colors"
        title="Add item to section"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
        </svg>
      </button>

      {/* ⋮ menu */}
      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="p-1 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="6" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="12" cy="18" r="2" />
          </svg>
        </button>

        {showMenu && (
          <div className="absolute right-0 top-full mt-1 w-36 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-10">
            <button
              onClick={() => {
                setShowMenu(false);
                setEditName(name);
                setEditing(true);
              }}
              className="w-full text-left px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-t-lg"
            >
              Rename
            </button>
            <button
              onClick={() => {
                setShowMenu(false);
                onDelete();
              }}
              className="w-full text-left px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-b-lg"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
