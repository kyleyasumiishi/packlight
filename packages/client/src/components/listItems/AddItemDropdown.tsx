import { useState, useRef, useEffect, useCallback } from 'react';
import type { Item } from 'shared';
import { searchItems, createItem } from '../../api/items.js';
import { formatWeight } from 'shared';

type SearchResult = Pick<Item, 'id' | 'name' | 'category' | 'weight' | 'weightUnit'>;

interface AddItemDropdownProps {
  sectionId: number | null;
  onAddItem: (itemId: number, sectionId: number | null) => Promise<void>;
  onClose: () => void;
}

export function AddItemDropdown({ sectionId, onAddItem, onClose }: AddItemDropdownProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [creating, setCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const searchVersionRef = useRef(0);

  useEffect(() => {
    inputRef.current?.focus();
    return () => {
      // Clean up debounce timer on unmount
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const doSearch = useCallback(async (q: string) => {
    if (q.trim().length === 0) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    // Track search version to discard stale responses
    const version = ++searchVersionRef.current;
    try {
      const data = await searchItems(q.trim());
      // Only apply results if this is still the latest search
      if (version === searchVersionRef.current) {
        setResults(data);
        setActiveIndex(-1);
      }
    } catch {
      if (version === searchVersionRef.current) {
        setResults([]);
      }
    } finally {
      if (version === searchVersionRef.current) {
        setLoading(false);
      }
    }
  }, []);

  function handleInputChange(value: string) {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(value), 200);
  }

  const hasExactMatch = results.some(
    (r) => r.name.toLowerCase() === query.trim().toLowerCase(),
  );

  // Total selectable items: results + optional "Create" option
  const showCreateOption = query.trim().length > 0 && !hasExactMatch;
  const totalOptions = results.length + (showCreateOption ? 1 : 0);

  async function handleSelectItem(itemId: number) {
    if (creating) return;
    setCreating(true);
    try {
      await onAddItem(itemId, sectionId);
      onClose();
    } catch {
      setCreating(false);
    }
  }

  async function handleCreateAndAdd() {
    if (creating || !query.trim()) return;
    setCreating(true);
    try {
      const newItem = await createItem({ name: query.trim() });
      await onAddItem(newItem.id, sectionId);
      onClose();
    } catch {
      setCreating(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < totalOptions - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : totalOptions - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < results.length) {
        handleSelectItem(results[activeIndex].id);
      } else if (activeIndex === results.length && showCreateOption) {
        handleCreateAndAdd();
      } else if (results.length === 1 && !showCreateOption) {
        // Single result, just select it
        handleSelectItem(results[0].id);
      } else if (showCreateOption && results.length === 0) {
        handleCreateAndAdd();
      }
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => handleInputChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search items..."
        className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-900 dark:text-white placeholder-gray-400"
        disabled={creating}
      />

      {/* Dropdown results */}
      {query.trim().length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-20 max-h-60 overflow-y-auto">
          {loading && results.length === 0 && (
            <div className="px-3 py-2 text-sm text-gray-400">Searching...</div>
          )}

          {results.map((result, index) => (
            <button
              key={result.id}
              onClick={() => handleSelectItem(result.id)}
              className={`w-full text-left px-3 py-2 flex items-center gap-2 text-sm transition-colors ${
                index === activeIndex
                  ? 'bg-emerald-50 dark:bg-emerald-900/20'
                  : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'
              }`}
              disabled={creating}
            >
              <span className="flex-1 min-w-0 truncate text-gray-900 dark:text-white">
                {result.name}
              </span>
              {result.category && (
                <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0">
                  {result.category}
                </span>
              )}
              {result.weight != null && result.weightUnit && (
                <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0 tabular-nums">
                  {formatWeight(result.weight, result.weightUnit)}
                </span>
              )}
            </button>
          ))}

          {/* Create option */}
          {showCreateOption && (
            <button
              onClick={handleCreateAndAdd}
              className={`w-full text-left px-3 py-2 text-sm border-t border-gray-100 dark:border-gray-700 transition-colors ${
                activeIndex === results.length
                  ? 'bg-emerald-50 dark:bg-emerald-900/20'
                  : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'
              }`}
              disabled={creating}
            >
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                Create &lsquo;{query.trim()}&rsquo;
              </span>
            </button>
          )}

          {!loading && results.length === 0 && !showCreateOption && (
            <div className="px-3 py-2 text-sm text-gray-400">No results</div>
          )}
        </div>
      )}
    </div>
  );
}
