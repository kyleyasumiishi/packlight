import { useState, useRef, useEffect, useCallback } from 'react';
import type { CreateTripInput, UpdateTripInput } from 'shared';

interface GeocodingResult {
  name: string;
  country: string;
  admin1?: string; // state/region
}

function formatSuggestion(r: GeocodingResult): string {
  const parts = [r.name];
  if (r.admin1) parts.push(r.admin1);
  if (r.country) parts.push(r.country);
  return parts.join(', ');
}

interface TripFormProps {
  initialData?: Partial<CreateTripInput>;
  onSubmit: (data: CreateTripInput | UpdateTripInput) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

export function TripForm({ initialData, onSubmit, onCancel, submitLabel = 'Create Trip' }: TripFormProps) {
  const [name, setName] = useState(initialData?.name ?? '');
  const [destination, setDestination] = useState(initialData?.destination ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [coverImageUrl, setCoverImageUrl] = useState(initialData?.coverImageUrl ?? '');
  const [startDate, setStartDate] = useState(initialData?.startDate ?? '');
  const [endDate, setEndDate] = useState(initialData?.endDate ?? '');
  const [notes, setNotes] = useState(initialData?.notes ?? '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Destination autocomplete
  const [suggestions, setSuggestions] = useState<GeocodingResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const destInputRef = useRef<HTMLInputElement>(null);

  const fetchSuggestions = useCallback(async (query: string) => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en`,
      );
      const data = await res.json();
      if (data.results && Array.isArray(data.results)) {
        setSuggestions(
          data.results.map((r: Record<string, unknown>) => ({
            name: r.name as string,
            country: r.country as string,
            admin1: r.admin1 as string | undefined,
          })),
        );
        setShowSuggestions(true);
      } else {
        setSuggestions([]);
      }
    } catch {
      setSuggestions([]);
    }
  }, []);

  function handleDestinationChange(value: string) {
    setDestination(value);
    setHighlightIndex(-1);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchSuggestions(value.trim());
    }, 300);
  }

  function selectSuggestion(suggestion: GeocodingResult) {
    // Use just the city name — the full formatted string (with state/country)
    // doesn't geocode reliably on the server's Open-Meteo lookup
    setDestination(suggestion.name);
    setSuggestions([]);
    setShowSuggestions(false);
    setHighlightIndex(-1);
  }

  function handleDestinationKeyDown(e: React.KeyboardEvent) {
    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter' && highlightIndex >= 0) {
      e.preventDefault();
      selectSuggestion(suggestions[highlightIndex]);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setHighlightIndex(-1);
    }
  }

  // Close suggestions on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node) &&
        destInputRef.current &&
        !destInputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    }
    if (showSuggestions) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showSuggestions]);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Trip name is required');
      return;
    }

    setError('');
    setSubmitting(true);

    const isEditing = !!initialData;

    // When editing, explicitly send null for cleared fields so the server unsets them.
    // When creating, only send truthy fields.
    const input: CreateTripInput | UpdateTripInput = { name: name.trim() };
    if (isEditing) {
      (input as UpdateTripInput).destination = destination.trim() || null;
      (input as UpdateTripInput).description = description.trim() || null;
      (input as UpdateTripInput).coverImageUrl = coverImageUrl.trim() || null;
      (input as UpdateTripInput).startDate = startDate || null;
      (input as UpdateTripInput).endDate = endDate || null;
      (input as UpdateTripInput).notes = notes.trim() || null;
    } else {
      if (destination.trim()) input.destination = destination.trim();
      if (description.trim()) input.description = description.trim();
      if (coverImageUrl.trim()) input.coverImageUrl = coverImageUrl.trim();
      if (startDate) input.startDate = startDate;
      if (endDate) input.endDate = endDate;
      if (notes.trim()) input.notes = notes.trim();
    }

    try {
      await onSubmit(input);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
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
        <label htmlFor="trip-name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Name *
        </label>
        <input
          id="trip-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          placeholder="Japan Spring 2026"
          required
        />
      </div>

      <div className="relative">
        <label htmlFor="trip-destination" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Destination
        </label>
        <input
          ref={destInputRef}
          id="trip-destination"
          type="text"
          value={destination}
          onChange={(e) => handleDestinationChange(e.target.value)}
          onKeyDown={handleDestinationKeyDown}
          onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
          autoComplete="off"
          className={inputClass}
          placeholder="Tokyo, Japan"
        />
        {showSuggestions && suggestions.length > 0 && (
          <div
            ref={suggestionsRef}
            className="absolute z-20 left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden"
          >
            {suggestions.map((s, i) => (
              <button
                key={`${s.name}-${s.country}-${s.admin1 ?? ''}`}
                type="button"
                onClick={() => selectSuggestion(s)}
                className={`w-full text-left px-3 py-2 text-sm ${
                  i === highlightIndex
                    ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
              >
                {formatSuggestion(s)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="trip-start" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Start Date
          </label>
          <input
            id="trip-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="trip-end" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            End Date
          </label>
          <input
            id="trip-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="trip-description" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Description
        </label>
        <textarea
          id="trip-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={inputClass}
          rows={2}
          placeholder="Two weeks exploring Tokyo, Kyoto, and Osaka"
        />
      </div>

      <div>
        <label htmlFor="trip-cover" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Cover Image URL
        </label>
        <input
          id="trip-cover"
          type="url"
          value={coverImageUrl}
          onChange={(e) => setCoverImageUrl(e.target.value)}
          className={inputClass}
          placeholder="https://example.com/photo.jpg"
        />
      </div>

      <div>
        <label htmlFor="trip-notes" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Notes
        </label>
        <textarea
          id="trip-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={inputClass}
          rows={3}
          placeholder="Private notes about this trip..."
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
