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
import type { PackingList, ListSection, WeightUnit, UpdateListInput } from 'shared';
import { getList, updateList, deleteList } from '../api/lists.js';
import {
  getSections,
  createSection,
  updateSection as updateSectionApi,
  deleteSection as deleteSectionApi,
  reorderSections,
} from '../api/sections.js';
import { SortableSection } from '../components/sections/SortableSection.js';
import { SectionForm } from '../components/sections/SectionForm.js';
import { SectionToggle } from '../components/lists/SectionToggle.js';
import { ListWeightSummary } from '../components/lists/ListWeightSummary.js';

export function ListDetailPage() {
  const { tripId, listId } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState<PackingList | null>(null);
  const [sections, setSections] = useState<ListSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddSection, setShowAddSection] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const loadList = useCallback(async () => {
    if (!tripId || !listId) return;
    try {
      const data = await getList(tripId, listId);
      setList(data);
      setNameValue(data.name);
    } catch {
      navigate(`/trips/${tripId}`);
    } finally {
      setLoading(false);
    }
  }, [tripId, listId, navigate]);

  const loadSections = useCallback(async () => {
    if (!tripId || !listId) return;
    try {
      const data = await getSections(tripId, listId);
      setSections(data);
    } catch {
      // ignore
    }
  }, [tripId, listId]);

  useEffect(() => {
    loadList();
    loadSections();
  }, [loadList, loadSections]);

  async function handleUpdateList(input: UpdateListInput) {
    if (!tripId || !listId) return;
    const updated = await updateList(tripId, listId, input);
    setList(updated);
  }

  async function handleToggleSections(show: boolean) {
    await handleUpdateList({ showSections: show });
  }

  async function handleChangeWeightUnit(unit: WeightUnit) {
    await handleUpdateList({ displayWeightUnit: unit });
  }

  async function handleRenameSave() {
    if (!editingName) return; // Guard against double-fire (Enter triggers blur)
    setEditingName(false);
    const trimmed = nameValue.trim();
    if (trimmed && trimmed !== list?.name) {
      await handleUpdateList({ name: trimmed });
    } else {
      setNameValue(list?.name ?? '');
    }
  }

  async function handleCreateSection(name: string) {
    if (!tripId || !listId) return;
    try {
      await createSection(tripId, listId, { name });
      setShowAddSection(false);
      await loadSections();
    } catch {
      // Keep form open so user can retry
    }
  }

  async function handleRenameSection(sectionId: number, name: string) {
    if (!tripId || !listId) return;
    try {
      await updateSectionApi(tripId, listId, String(sectionId), { name });
      await loadSections();
    } catch {
      // Reload to reset to server state
      await loadSections();
    }
  }

  async function handleDeleteSection(sectionId: number) {
    if (!tripId || !listId) return;
    try {
      await deleteSectionApi(tripId, listId, String(sectionId));
      await loadSections();
      await loadList(); // Refresh stats (items may have moved to Uncategorized)
    } catch {
      // ignore
    }
  }

  async function handleDeleteList() {
    if (!tripId || !listId) return;
    try {
      await deleteList(tripId, listId);
      navigate(`/trips/${tripId}`);
    } catch {
      // ignore
    }
  }

  async function handleSectionDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id || !tripId || !listId) return;

    const oldIndex = sections.findIndex((s) => String(s.id) === active.id);
    const newIndex = sections.findIndex((s) => String(s.id) === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    // Optimistic reorder
    const reordered = [...sections];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);
    setSections(reordered);

    try {
      await reorderSections(tripId, listId, reordered.map((s) => s.id));
    } catch {
      await loadSections(); // Revert on failure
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

  if (!list) return null;

  const showSections = list.showSections;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 pb-24 md:pb-8">
      {/* Back link */}
      <button
        onClick={() => navigate(`/trips/${tripId}`)}
        className="text-sm text-gray-500 dark:text-gray-400 hover:text-emerald-500 mb-4 inline-flex items-center gap-1"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Back to Trip
      </button>

      {/* List header */}
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            {editingName ? (
              <input
                type="text"
                value={nameValue}
                onChange={(e) => setNameValue(e.target.value)}
                onBlur={handleRenameSave}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRenameSave();
                  if (e.key === 'Escape') {
                    setNameValue(list.name);
                    setEditingName(false);
                  }
                }}
                autoFocus
                className="text-2xl font-bold bg-transparent border-b-2 border-emerald-500 text-gray-900 dark:text-white focus:outline-none w-full"
              />
            ) : (
              <h1
                onClick={() => setEditingName(true)}
                className="text-2xl font-bold text-gray-900 dark:text-white cursor-pointer hover:text-emerald-500 transition-colors"
                title="Click to rename"
              >
                {list.name}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SectionToggle
              showSections={list.showSections}
              displayWeightUnit={list.displayWeightUnit}
              onToggleSections={handleToggleSections}
              onChangeWeightUnit={handleChangeWeightUnit}
            />
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="p-1.5 text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 transition-colors"
              title="Delete list"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Weight summary */}
        <div className="mt-2">
          <ListWeightSummary
            totalWeight={list.totalWeight}
            displayWeightUnit={list.displayWeightUnit}
            packedCount={list.packedCount ?? 0}
            totalCount={list.totalCount ?? 0}
          />
        </div>
      </div>

      {/* Sections (grouped view) */}
      {showSections && (
        <>
          {/* Add section button */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Sections</h2>
            <button
              onClick={() => setShowAddSection(true)}
              className="text-sm text-emerald-500 hover:text-emerald-600 font-medium transition-colors"
            >
              + Add Section
            </button>
          </div>

          {showAddSection && (
            <div className="mb-4">
              <SectionForm
                onSubmit={handleCreateSection}
                onCancel={() => setShowAddSection(false)}
              />
            </div>
          )}

          {/* Sortable sections */}
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleSectionDragEnd}
          >
            <SortableContext
              items={sections.map((s) => String(s.id))}
              strategy={verticalListSortingStrategy}
            >
              {sections.map((section) => (
                <SortableSection
                  key={section.id}
                  section={section}
                  itemCount={0}
                  onRename={(name) => handleRenameSection(section.id, name)}
                  onDelete={() => handleDeleteSection(section.id)}
                />
              ))}
            </SortableContext>
          </DndContext>

          {/* Uncategorized bucket */}
          <div className="border border-dashed border-gray-300 dark:border-gray-700 rounded-lg mb-3 overflow-hidden">
            <div className="bg-gray-50 dark:bg-gray-800/30 px-3 py-2 flex items-center gap-2">
              <h3 className="flex-1 text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                Uncategorized
              </h3>
              {/* + Add item placeholder for Phase 5a */}
              <button
                disabled
                className="p-1 text-gray-300 dark:text-gray-600 cursor-not-allowed"
                title="Add items coming in Phase 5"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
              </button>
            </div>
            <div className="px-4 py-3 text-sm text-gray-400 dark:text-gray-500 text-center">
              No items yet
            </div>
          </div>
        </>
      )}

      {/* Flat view */}
      {!showSections && (
        <div className="border border-dashed border-gray-300 dark:border-gray-700 rounded-lg overflow-hidden">
          <div className="px-4 py-8 text-sm text-gray-400 dark:text-gray-500 text-center">
            <p>No items yet. Add items in grouped view.</p>
            <p className="mt-1 text-xs">Flat view shows all items in a single list. Drag-and-drop is disabled.</p>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-sm w-full border border-gray-200 dark:border-gray-800">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Delete List?</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              This will permanently delete &ldquo;{list.name}&rdquo; and all its sections and items. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleDeleteList}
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
