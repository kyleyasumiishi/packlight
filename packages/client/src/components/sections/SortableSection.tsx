import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import type { ListSection, ListItem, WeightUnit } from 'shared';
import { SectionHeader } from './SectionHeader.js';
import { SortableListItem } from '../listItems/SortableListItem.js';
import { AddItemDropdown } from '../listItems/AddItemDropdown.js';

interface SortableSectionProps {
  section: ListSection;
  sectionItems: ListItem[];
  itemCount: number;
  sectionWeight: string;
  displayWeightUnit: WeightUnit;
  dragDisabled?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onAddItemClick: () => void;
  addItemDropdownOpen: boolean;
  onAddItem: (itemId: number, sectionId: number | null) => Promise<void>;
  onCloseAddItem: () => void;
  onTogglePacked: (listItemId: number) => void;
  onUpdateQuantity: (listItemId: number, quantity: number) => void;
  onRemoveItem: (listItemId: number) => void;
}

export function SortableSection({
  section,
  sectionItems,
  itemCount,
  sectionWeight,
  displayWeightUnit,
  dragDisabled,
  isCollapsed,
  onToggleCollapse,
  onRename,
  onDelete,
  onAddItemClick,
  addItemDropdownOpen,
  onAddItem,
  onCloseAddItem,
  onTogglePacked,
  onUpdateQuantity,
  onRemoveItem,
}: SortableSectionProps) {
  const {
    attributes,
    listeners,
    setNodeRef: setSortableRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: `section-${section.id}` });

  // Make the section body a droppable zone for items
  const { setNodeRef: setDroppableRef } = useDroppable({
    id: `droppable-section-${section.id}`,
    data: { sectionId: section.id },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const itemIds = sectionItems.map((li) => String(li.id));

  return (
    <div ref={setSortableRef} style={style} {...attributes}>
      <div className={`border border-gray-200 dark:border-gray-800 rounded-lg mb-3 ${isDragging ? 'opacity-50' : ''}`}>
        <div className="bg-gray-50 dark:bg-gray-800/50 px-3">
          <SectionHeader
            name={section.name}
            itemCount={itemCount}
            sectionWeight={sectionWeight}
            isCollapsed={isCollapsed}
            onToggleCollapse={onToggleCollapse}
            onRename={onRename}
            onDelete={onDelete}
            onAddItemClick={onAddItemClick}
            dragHandleProps={listeners}
            isDragging={isDragging}
          />
        </div>
        {!isCollapsed && (
          <>
            {addItemDropdownOpen && (
              <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-800">
                <AddItemDropdown
                  sectionId={section.id}
                  onAddItem={onAddItem}
                  onClose={onCloseAddItem}
                />
              </div>
            )}
            <div ref={setDroppableRef} className="min-h-[8px]">
              {sectionItems.length > 0 ? (
                <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
                  {sectionItems.map((li) => (
                    <SortableListItem
                      key={li.id}
                      listItem={li}
                      displayWeightUnit={displayWeightUnit}
                      onTogglePacked={onTogglePacked}
                      onUpdateQuantity={onUpdateQuantity}
                      onRemove={onRemoveItem}
                      dragDisabled={dragDisabled}
                    />
                  ))}
                </SortableContext>
              ) : (
                !addItemDropdownOpen && (
                  <div className="px-4 py-3 text-sm text-gray-400 dark:text-gray-500 text-center">
                    No items yet
                  </div>
                )
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
