import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
import type { PackingList, ListSection, ListItem, WeightUnit, UpdateListInput } from 'shared';
import { getList, updateList, deleteList } from '../api/lists.js';
import {
  getSections,
  createSection,
  updateSection as updateSectionApi,
  deleteSection as deleteSectionApi,
  reorderSections,
} from '../api/sections.js';
import {
  getListItems,
  addToList,
  updateListItem,
  removeFromList,
} from '../api/listItems.js';
import { SortableSection } from '../components/sections/SortableSection.js';
import { SectionForm } from '../components/sections/SectionForm.js';
import { SectionToggle } from '../components/lists/SectionToggle.js';
import { ListWeightSummary } from '../components/lists/ListWeightSummary.js';
import { ListItemRow } from '../components/listItems/ListItemRow.js';
import { AddItemDropdown } from '../components/listItems/AddItemDropdown.js';
import { computeSectionWeight, computeListWeight } from '../hooks/useWeightDisplay.js';

export function ListDetailPage() {
  const { tripId, listId } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState<PackingList | null>(null);
  const [sections, setSections] = useState<ListSection[]>([]);
  const [listItemsData, setListItemsData] = useState<ListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddSection, setShowAddSection] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [addItemSectionId, setAddItemSectionId] = useState<number | null | undefined>(undefined);
  const quantityTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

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

  const loadListItems = useCallback(async () => {
    if (!tripId || !listId) return;
    try {
      const data = await getListItems(tripId, listId);
      setListItemsData(data);
    } catch {
      // ignore
    }
  }, [tripId, listId]);

  useEffect(() => {
    loadList();
    loadSections();
    loadListItems();
  }, [loadList, loadSections, loadListItems]);

  // Group items by section
  const itemsBySection = useMemo(() => {
    const map = new Map<number | null, ListItem[]>();
    for (const li of listItemsData) {
      const key = li.sectionId;
      const arr = map.get(key) ?? [];
      arr.push(li);
      map.set(key, arr);
    }
    // Sort items within each section by sortOrder
    for (const arr of map.values()) {
      arr.sort((a, b) => a.sortOrder - b.sortOrder);
    }
    return map;
  }, [listItemsData]);

  // Compute weight totals
  const displayUnit = list?.displayWeightUnit ?? 'lb';
  const showSections = list?.showSections ?? true;
  const listWeight = useMemo(
    () => computeListWeight(listItemsData, displayUnit),
    [listItemsData, displayUnit],
  );
  const packedCount = useMemo(
    () => listItemsData.filter((li) => li.isPacked).length,
    [listItemsData],
  );

  // Flat view: all items ordered by section sortOrder then item sortOrder
  // Must be above early returns to maintain consistent hook call order
  const flatItems = useMemo(() => {
    if (showSections) return [];
    const sectionOrder = new Map<number | null, number>();
    for (const s of sections) {
      sectionOrder.set(s.id, s.sortOrder);
    }
    // Uncategorized comes last
    sectionOrder.set(null, Number.MAX_SAFE_INTEGER);

    return [...listItemsData].sort((a, b) => {
      const sA = sectionOrder.get(a.sectionId) ?? Number.MAX_SAFE_INTEGER;
      const sB = sectionOrder.get(b.sectionId) ?? Number.MAX_SAFE_INTEGER;
      if (sA !== sB) return sA - sB;
      return a.sortOrder - b.sortOrder;
    });
  }, [showSections, listItemsData, sections]);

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
    if (!editingName) return;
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
      await loadSections();
    }
  }

  async function handleDeleteSection(sectionId: number) {
    if (!tripId || !listId) return;
    try {
      await deleteSectionApi(tripId, listId, String(sectionId));
      await loadSections();
      await loadListItems();
      await loadList();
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

    const reordered = [...sections];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);
    setSections(reordered);

    try {
      await reorderSections(tripId, listId, reordered.map((s) => s.id));
    } catch {
      await loadSections();
    }
  }

  async function handleAddItem(itemId: number, sectionId: number | null) {
    if (!tripId || !listId) return;
    await addToList(tripId, listId, { itemId, sectionId });
    await loadListItems();
    await loadList();
  }

  async function handleTogglePacked(listItemId: number) {
    if (!tripId || !listId) return;
    const li = listItemsData.find((i) => i.id === listItemId);
    if (!li) return;

    // Optimistic update
    setListItemsData((prev) =>
      prev.map((item) =>
        item.id === listItemId ? { ...item, isPacked: !item.isPacked } : item,
      ),
    );

    try {
      await updateListItem(tripId, listId, listItemId, { isPacked: !li.isPacked });
    } catch {
      // Revert on failure
      setListItemsData((prev) =>
        prev.map((item) =>
          item.id === listItemId ? { ...item, isPacked: li.isPacked } : item,
        ),
      );
    }
  }

  function handleUpdateQuantity(listItemId: number, quantity: number) {
    if (!tripId || !listId) return;

    // Optimistic update
    setListItemsData((prev) =>
      prev.map((item) =>
        item.id === listItemId ? { ...item, quantity } : item,
      ),
    );

    // Debounce the API call so rapid clicks only send one request
    const existing = quantityTimers.current.get(listItemId);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(async () => {
      quantityTimers.current.delete(listItemId);
      try {
        await updateListItem(tripId!, listId!, listItemId, { quantity });
      } catch {
        // Reload to get server state on failure
        await loadListItems();
      }
    }, 400);

    quantityTimers.current.set(listItemId, timer);
  }

  async function handleRemoveItem(listItemId: number) {
    if (!tripId || !listId) return;
    try {
      await removeFromList(tripId, listId, listItemId);
      await loadListItems();
      await loadList();
    } catch {
      // ignore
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
            totalWeight={listWeight.value}
            displayWeightUnit={displayUnit}
            packedCount={packedCount}
            totalCount={listItemsData.length}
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
              {sections.map((section) => {
                const sectionItems = itemsBySection.get(section.id) ?? [];
                const sectionWeight = computeSectionWeight(sectionItems, displayUnit);
                return (
                  <SortableSection
                    key={section.id}
                    section={section}
                    sectionItems={sectionItems}
                    itemCount={sectionItems.length}
                    sectionWeight={sectionWeight.formatted}
                    displayWeightUnit={displayUnit}
                    onRename={(name) => handleRenameSection(section.id, name)}
                    onDelete={() => handleDeleteSection(section.id)}
                    onAddItemClick={() => setAddItemSectionId(section.id)}
                    addItemDropdownOpen={addItemSectionId === section.id}
                    onAddItem={handleAddItem}
                    onCloseAddItem={() => setAddItemSectionId(undefined)}
                    onTogglePacked={handleTogglePacked}
                    onUpdateQuantity={handleUpdateQuantity}
                    onRemoveItem={handleRemoveItem}
                  />
                );
              })}
            </SortableContext>
          </DndContext>

          {/* Uncategorized bucket */}
          {(() => {
            const uncategorizedItems = itemsBySection.get(null) ?? [];
            const uncatWeight = computeSectionWeight(uncategorizedItems, displayUnit);
            return (
              <div className="border border-dashed border-gray-300 dark:border-gray-700 rounded-lg mb-3">
                <div className="bg-gray-50 dark:bg-gray-800/30 px-3 py-2 flex items-center gap-2">
                  <h3 className="flex-1 text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    Uncategorized
                  </h3>
                  <span className="text-xs text-gray-400 dark:text-gray-500">
                    {uncategorizedItems.length} {uncategorizedItems.length === 1 ? 'item' : 'items'}
                  </span>
                  {uncatWeight.value != null && (
                    <span className="text-xs text-gray-400 dark:text-gray-500 tabular-nums">
                      {uncatWeight.formatted}
                    </span>
                  )}
                  <button
                    onClick={() => setAddItemSectionId(null)}
                    className="p-1 text-emerald-500 hover:text-emerald-600 transition-colors"
                    title="Add item"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                  </button>
                </div>
                {addItemSectionId === null && (
                  <div className="px-3 py-2">
                    <AddItemDropdown
                      sectionId={null}
                      onAddItem={handleAddItem}
                      onClose={() => setAddItemSectionId(undefined)}
                    />
                  </div>
                )}
                {uncategorizedItems.length > 0 ? (
                  <div>
                    {uncategorizedItems.map((li) => (
                      <ListItemRow
                        key={li.id}
                        listItem={li}
                        displayWeightUnit={displayUnit}
                        onTogglePacked={handleTogglePacked}
                        onUpdateQuantity={handleUpdateQuantity}
                        onRemove={handleRemoveItem}
                        dragDisabled
                      />
                    ))}
                  </div>
                ) : (
                  addItemSectionId !== null && (
                    <div className="px-4 py-3 text-sm text-gray-400 dark:text-gray-500 text-center">
                      No items yet
                    </div>
                  )
                )}
              </div>
            );
          })()}
        </>
      )}

      {/* Flat view */}
      {!showSections && (
        <div className="border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden">
          {flatItems.length > 0 ? (
            <div>
              {flatItems.map((li) => (
                <ListItemRow
                  key={li.id}
                  listItem={li}
                  displayWeightUnit={displayUnit}
                  onTogglePacked={handleTogglePacked}
                  onUpdateQuantity={handleUpdateQuantity}
                  onRemove={handleRemoveItem}
                  dragDisabled
                />
              ))}
            </div>
          ) : (
            <div className="px-4 py-8 text-sm text-gray-400 dark:text-gray-500 text-center">
              <p>No items yet. Add items in grouped view.</p>
              <p className="mt-1 text-xs">Flat view shows all items in a single list. Drag-and-drop is disabled.</p>
            </div>
          )}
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
