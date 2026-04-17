import { useState, useEffect } from 'react';
import type { CreateItemInput, UpdateItemInput, WeightUnit } from 'shared';
import { getCategories } from '../../api/items.js';

interface ItemFormProps {
  initialData?: Partial<CreateItemInput>;
  onSubmit: (data: CreateItemInput | UpdateItemInput) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

export function ItemForm({ initialData, onSubmit, onCancel, submitLabel = 'Create Item' }: ItemFormProps) {
  const [name, setName] = useState(initialData?.name ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [weight, setWeight] = useState(initialData?.weight?.toString() ?? '');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(initialData?.weightUnit ?? 'g');
  const [photoUrl, setPhotoUrl] = useState(initialData?.photoUrl ?? '');
  const [notes, setNotes] = useState(initialData?.notes ?? '');
  const [category, setCategory] = useState(initialData?.category ?? '');
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Item name is required');
      return;
    }

    setError('');
    setSubmitting(true);

    const isEditing = !!initialData;
    const parsedWeight = weight.trim() ? parseFloat(weight) : undefined;

    if (parsedWeight !== undefined && (isNaN(parsedWeight) || parsedWeight < 0)) {
      setError('Weight must be a positive number');
      setSubmitting(false);
      return;
    }

    if (isEditing) {
      const updateInput: UpdateItemInput = {
        name: name.trim(),
        description: description.trim() || null,
        weight: parsedWeight ?? null,
        weightUnit: parsedWeight != null ? weightUnit : null,
        photoUrl: photoUrl.trim() || null,
        notes: notes.trim() || null,
        category: category.trim() || null,
      };

      try {
        await onSubmit(updateInput);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const input: CreateItemInput = { name: name.trim() };
    if (description.trim()) input.description = description.trim();
    if (parsedWeight != null) {
      input.weight = parsedWeight;
      input.weightUnit = weightUnit;
    }
    if (photoUrl.trim()) input.photoUrl = photoUrl.trim();
    if (notes.trim()) input.notes = notes.trim();
    if (category.trim()) input.category = category.trim();

    try {
      await onSubmit(input);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg">
          {error}
        </div>
      )}

      <div>
        <label htmlFor="item-name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Name *
        </label>
        <input
          id="item-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          placeholder="Arc'teryx Atom LT Jacket"
          required
        />
      </div>

      <div>
        <label htmlFor="item-description" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Description
        </label>
        <textarea
          id="item-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={inputClass}
          rows={2}
          placeholder="Lightweight insulated jacket"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="item-weight" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Weight
          </label>
          <input
            id="item-weight"
            type="number"
            step="any"
            min="0"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className={inputClass}
            placeholder="340"
          />
        </div>
        <div>
          <label htmlFor="item-weight-unit" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Unit
          </label>
          <select
            id="item-weight-unit"
            value={weightUnit}
            onChange={(e) => setWeightUnit(e.target.value as WeightUnit)}
            className={inputClass}
          >
            <option value="g">grams (g)</option>
            <option value="lb">pounds (lb)</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="item-category" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Category
        </label>
        <input
          id="item-category"
          type="text"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={inputClass}
          placeholder="Clothing"
          list="item-categories"
        />
        <datalist id="item-categories">
          {categories.map((cat) => (
            <option key={cat} value={cat} />
          ))}
        </datalist>
      </div>

      <div>
        <label htmlFor="item-photo" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Photo URL
        </label>
        <input
          id="item-photo"
          type="url"
          value={photoUrl}
          onChange={(e) => setPhotoUrl(e.target.value)}
          className={inputClass}
          placeholder="https://example.com/photo.jpg"
        />
      </div>

      <div>
        <label htmlFor="item-notes" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Notes
        </label>
        <textarea
          id="item-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={inputClass}
          rows={2}
          placeholder="Private notes about this item..."
        />
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 px-4 py-2 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {submitting ? 'Saving...' : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
