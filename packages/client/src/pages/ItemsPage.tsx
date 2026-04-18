import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Item, CreateItemInput, UpdateItemInput } from 'shared';
import { formatWeight } from 'shared';
import { getItems, createItem, getCategories } from '../api/items.js';
import { ItemCard } from '../components/items/ItemCard.js';
import { ItemForm } from '../components/items/ItemForm.js';
import { Pagination } from '../components/ui/Pagination.js';
import { useItemsPerPage, paginate } from '../hooks/usePerPage.js';
import { useCompactView } from '../hooks/useCompactView.js';

type SortOption = 'recent' | 'name_asc' | 'name_desc' | 'weight_asc' | 'weight_desc';

export function ItemsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [categories, setCategories] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const { perPage } = useItemsPerPage();
  const { compactView } = useCompactView();
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const { pageItems, totalPages, clampedPage } = paginate(items, page, perPage);

  // Auto-correct page if it's out of bounds (e.g. after filtering reduces results)
  useEffect(() => {
    if (clampedPage !== page) setPage(clampedPage);
  }, [clampedPage, page]);

  // Debounce search input
  useEffect(() => {
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [search]);

  const loadItems = useCallback(async () => {
    try {
      const data = await getItems({
        search: debouncedSearch || undefined,
        category: categoryFilter || undefined,
        sortBy: sortBy === 'recent' ? undefined : sortBy,
      });
      setItems(data);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, sortBy]);

  const loadCategories = useCallback(async () => {
    try {
      const cats = await getCategories();
      setCategories(cats);
    } catch {
      // handled
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Reset to page 1 when filters or perPage change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryFilter, sortBy, perPage]);

  async function handleCreate(input: CreateItemInput | UpdateItemInput) {
    await createItem(input as CreateItemInput);
    setShowForm(false);
    await loadItems();
    await loadCategories();
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 pb-24 md:pb-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Items</h1>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors"
        >
          + New Item
        </button>
      </div>

      {showForm && (
        <div className="mb-8 p-6 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Create Item</h2>
          <ItemForm onSubmit={handleCreate} onCancel={() => setShowForm(false)} />
        </div>
      )}

      {/* Search and filter controls */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items..."
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
        >
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
        >
          <option value="recent">Recently updated</option>
          <option value="name_asc">Name A-Z</option>
          <option value="name_desc">Name Z-A</option>
          <option value="weight_asc">Weight: Low to High</option>
          <option value="weight_desc">Weight: High to Low</option>
        </select>
      </div>

      {items.length === 0 && !showForm ? (
        <div className="text-center py-20">
          <div className="text-5xl mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-gray-300 dark:text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            {search || categoryFilter ? 'No items match your search' : 'No items yet'}
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            {search || categoryFilter
              ? 'Try adjusting your filters.'
              : 'Add your first gear item to start building your catalog.'}
          </p>
          {!search && !categoryFilter && (
            <button
              onClick={() => setShowForm(true)}
              className="px-4 py-2 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors"
            >
              + New Item
            </button>
          )}
        </div>
      ) : (
        <>
          {compactView ? (
            <div className="border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden divide-y divide-gray-100 dark:divide-gray-800">
              {pageItems.map((item) => (
                <Link
                  key={item.id}
                  to={`/items/${item.id}`}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                >
                  <span className="flex-1 min-w-0 font-medium text-sm text-gray-900 dark:text-white truncate">
                    {item.name}
                  </span>
                  {item.category && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 flex-shrink-0">
                      {item.category}
                    </span>
                  )}
                  <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums flex-shrink-0 w-16 text-right">
                    {item.weight != null && item.weightUnit
                      ? formatWeight(item.weight, item.weightUnit)
                      : '—'}
                  </span>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-300 dark:text-gray-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {pageItems.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
