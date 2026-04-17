import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import type { CreateItemInput, UpdateItemInput } from 'shared';
import { getItem, updateItem, deleteItem, type ItemDetail } from '../api/items.js';
import { CoverImage } from '../components/ui/CoverImage.js';
import { WeightBadge } from '../components/ui/WeightBadge.js';
import { ItemForm } from '../components/items/ItemForm.js';
import { ItemTripHistory } from '../components/items/ItemTripHistory.js';

export function ItemDetailPage() {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const loadItem = useCallback(async () => {
    if (!itemId) return;
    try {
      const data = await getItem(itemId);
      setItem(data);
    } catch {
      setItem(null);
    } finally {
      setLoading(false);
    }
  }, [itemId]);

  useEffect(() => {
    loadItem();
  }, [loadItem]);

  async function handleUpdate(input: CreateItemInput | UpdateItemInput) {
    if (!itemId) return;
    await updateItem(itemId, input as UpdateItemInput);
    setEditing(false);
    await loadItem();
  }

  async function handleDelete() {
    if (!itemId) return;
    await deleteItem(itemId);
    navigate('/items');
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Item not found</h1>
        <button
          onClick={() => navigate('/items')}
          className="text-emerald-600 dark:text-emerald-400 hover:underline"
        >
          Back to Items
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-24 md:pb-8">
      {/* Back link */}
      <button
        onClick={() => navigate('/items')}
        className="text-sm text-gray-500 dark:text-gray-400 hover:text-emerald-500 dark:hover:text-emerald-400 mb-4 inline-flex items-center gap-1"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Back to Items
      </button>

      {editing ? (
        <div className="p-6 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Edit Item</h2>
          <ItemForm
            initialData={{
              name: item.name,
              description: item.description ?? undefined,
              weight: item.weight ?? undefined,
              weightUnit: item.weightUnit ?? undefined,
              photoUrl: item.photoUrl ?? undefined,
              notes: item.notes ?? undefined,
              category: item.category ?? undefined,
            }}
            onSubmit={handleUpdate}
            onCancel={() => setEditing(false)}
            submitLabel="Save Changes"
          />
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 overflow-hidden">
          {/* Header with photo */}
          <div className="flex flex-col sm:flex-row gap-6 p-6">
            {item.photoUrl ? (
              <CoverImage
                url={item.photoUrl}
                alt={item.name}
                className="w-full sm:w-40 h-40 rounded-lg flex-shrink-0"
              />
            ) : (
              <div className="w-full sm:w-40 h-40 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-gray-300 dark:text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
            )}

            <div className="flex-1">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                    {item.name}
                  </h1>
                  <div className="flex items-center gap-3 mt-2">
                    {item.category && (
                      <span className="text-sm px-3 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                        {item.category}
                      </span>
                    )}
                    <WeightBadge weight={item.weight} weightUnit={item.weightUnit} className="text-sm" />
                  </div>
                </div>

                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => setEditing(true)}
                    className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="px-3 py-1.5 text-sm text-red-600 dark:text-red-400 border border-red-300 dark:border-red-800 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>

              {item.description && (
                <p className="text-gray-600 dark:text-gray-400 mt-3">
                  {item.description}
                </p>
              )}

              {item.notes && (
                <div className="mt-4">
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 whitespace-pre-wrap">
                    {item.notes}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Trip history */}
          <div className="border-t border-gray-200 dark:border-gray-800 p-6">
            <ItemTripHistory tripHistory={item.tripHistory} />
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-sm w-full border border-gray-200 dark:border-gray-800">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              Delete Item
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Are you sure you want to delete "{item.name}"? This will also remove it from all packing lists. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleDelete}
                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 transition-colors"
              >
                Delete
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
