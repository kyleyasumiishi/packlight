import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { Trip, UpdateTripInput, PackingList } from 'shared';
import { getTrip, updateTrip, deleteTrip, toggleFavorite } from '../api/trips.js';
import { getLists, createList, reorderLists } from '../api/lists.js';
import { CoverImage } from '../components/ui/CoverImage.js';
import { TripWeather } from '../components/trips/TripWeather.js';
import { TripForm } from '../components/trips/TripForm.js';
import { TripCopyButton } from '../components/trips/TripCopyButton.js';
import { ShareTripButton } from '../components/trips/ShareTripButton.js';
import { SortableListCard } from '../components/lists/SortableListCard.js';
import { ListForm } from '../components/lists/ListForm.js';

function formatDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return '';
  const fmt = (d: string) => {
    const date = new Date(d + 'T00:00:00Z');
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  };
  if (start && end) return `${fmt(start)} — ${fmt(end)}`;
  if (start) return `From ${fmt(start)}`;
  return `Until ${fmt(end!)}`;
}

export function TripDetailPage() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [lists, setLists] = useState<PackingList[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCreateList, setShowCreateList] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const loadTrip = useCallback(async () => {
    if (!tripId) return;
    try {
      const data = await getTrip(tripId);
      setTrip(data);
    } catch {
      navigate('/trips');
    } finally {
      setLoading(false);
    }
  }, [tripId, navigate]);

  const loadLists = useCallback(async () => {
    if (!tripId) return;
    try {
      const data = await getLists(tripId);
      setLists(data);
    } catch {
      // ignore
    }
  }, [tripId]);

  useEffect(() => {
    loadTrip();
    loadLists();
  }, [loadTrip, loadLists]);

  async function handleCreateList(name: string) {
    if (!tripId) return;
    try {
      await createList(tripId, { name });
      setShowCreateList(false);
      await loadLists();
    } catch {
      // Keep form open so user can retry
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id || !tripId) return;

    const oldIndex = lists.findIndex((l) => String(l.id) === active.id);
    const newIndex = lists.findIndex((l) => String(l.id) === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    // Optimistic reorder
    const reordered = [...lists];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);
    setLists(reordered);

    try {
      await reorderLists(tripId, reordered.map((l) => l.id));
    } catch {
      await loadLists(); // Revert on failure
    }
  }

  function getNextListName(): string {
    const existing = new Set(lists.map((l) => l.name));
    let n = 1;
    while (existing.has(`Packing List ${n}`)) {
      n++;
    }
    return `Packing List ${n}`;
  }

  async function handleUpdate(input: UpdateTripInput) {
    if (!tripId) return;
    await updateTrip(tripId, input);
    setEditing(false);
    await loadTrip();
  }

  async function handleDelete() {
    if (!tripId) return;
    setDeleting(true);
    try {
      await deleteTrip(tripId);
      navigate('/trips');
    } catch {
      setDeleting(false);
    }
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

  if (!trip) return null;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-24 md:pb-8">
      {/* Back link */}
      <button
        onClick={() => navigate('/trips')}
        className="text-sm text-gray-500 dark:text-gray-400 hover:text-emerald-500 mb-4 inline-flex items-center gap-1"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Back to Trips
      </button>

      {/* Cover image */}
      <CoverImage
        url={trip.coverImageUrl}
        alt={trip.name}
        className="w-full h-48 sm:h-64 rounded-lg mb-6"
      />

      {/* Trip header */}
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{trip.name}</h1>
              <button
                onClick={async () => {
                  const prev = trip.isFavorite;
                  setTrip({ ...trip, isFavorite: !prev });
                  try {
                    await toggleFavorite(tripId!);
                  } catch {
                    setTrip({ ...trip, isFavorite: prev });
                  }
                }}
                className={`p-1 transition-colors ${trip.isFavorite ? 'text-yellow-400' : 'text-gray-300 dark:text-gray-600 hover:text-yellow-400'}`}
                aria-label={trip.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill={trip.isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </button>
            </div>
            {trip.destination && (
              <p className="text-gray-500 dark:text-gray-400 mt-1">{trip.destination}</p>
            )}
            {(trip.startDate || trip.endDate) && (
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                {formatDateRange(trip.startDate, trip.endDate)}
              </p>
            )}
          </div>
          <button
            onClick={() => setEditing(!editing)}
            className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            {editing ? 'Cancel' : 'Edit'}
          </button>
        </div>

        {trip.description && !editing && (
          <p className="text-gray-600 dark:text-gray-300 mt-3">{trip.description}</p>
        )}
      </div>

      {/* Edit form */}
      {editing && (
        <div className="mb-6 p-6 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Edit Trip</h2>
          <TripForm
            initialData={{
              name: trip.name,
              destination: trip.destination ?? undefined,
              description: trip.description ?? undefined,
              coverImageUrl: trip.coverImageUrl ?? undefined,
              startDate: trip.startDate ?? undefined,
              endDate: trip.endDate ?? undefined,
              notes: trip.notes ?? undefined,
            }}
            onSubmit={handleUpdate}
            onCancel={() => setEditing(false)}
            submitLabel="Save Changes"
          />
        </div>
      )}

      {/* Weather */}
      <TripWeather weather={trip.weather} destination={trip.destination} />

      {/* Notes (private) */}
      {trip.notes && !editing && (
        <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500 mb-1">Notes</p>
          <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap">{trip.notes}</p>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2 mt-6">
        <TripCopyButton tripId={tripId!} />
        <ShareTripButton
          tripId={tripId!}
          shareToken={trip.shareToken}
          onUpdate={loadTrip}
        />
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="px-3 py-1.5 text-sm border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        >
          Delete Trip
        </button>
      </div>

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-sm w-full border border-gray-200 dark:border-gray-800">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Delete Trip?</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              This will permanently delete &ldquo;{trip.name}&rdquo; and all its packing lists. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 disabled:opacity-50 transition-colors"
              >
                {deleting ? 'Deleting...' : 'Delete'}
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

      {/* Packing Lists */}
      <div className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Packing Lists</h2>
          <button
            onClick={() => setShowCreateList(true)}
            className="px-3 py-1.5 text-sm bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors"
          >
            + New List
          </button>
        </div>

        {showCreateList && (
          <div className="mb-4">
            <ListForm
              initialName={getNextListName()}
              onSubmit={handleCreateList}
              onCancel={() => setShowCreateList(false)}
              submitLabel="Create"
            />
          </div>
        )}

        {lists.length === 0 && !showCreateList ? (
          <div className="text-center py-12 bg-gray-50 dark:bg-gray-800/30 rounded-lg border border-dashed border-gray-300 dark:border-gray-700">
            <p className="text-gray-500 dark:text-gray-400 mb-3">No packing lists yet.</p>
            <button
              onClick={() => setShowCreateList(true)}
              className="px-4 py-2 text-sm bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors"
            >
              Create Your First List
            </button>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={lists.map((l) => String(l.id))}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {lists.map((list) => (
                  <SortableListCard
                    key={list.id}
                    list={list}
                    tripId={tripId!}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
}
