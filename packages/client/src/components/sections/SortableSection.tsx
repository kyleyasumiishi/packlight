import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ListSection, ListItem, WeightUnit } from 'shared';
import { SectionHeader } from './SectionHeader.js';
import { ListItemRow } from '../listItems/ListItemRow.js';
import { AddItemDropdown } from '../listItems/AddItemDropdown.js';

interface SortableSectionProps {
  section: ListSection;
  sectionItems: ListItem[];
  itemCount: number;
  sectionWeight: string;
  displayWeightUnit: WeightUnit;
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
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: String(section.id) });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <div className="border border-gray-200 dark:border-gray-800 rounded-lg mb-3">
        <div className="bg-gray-50 dark:bg-gray-800/50 px-3">
          <SectionHeader
            name={section.name}
            itemCount={itemCount}
            sectionWeight={sectionWeight}
            onRename={onRename}
            onDelete={onDelete}
            onAddItemClick={onAddItemClick}
            dragHandleProps={listeners}
            isDragging={isDragging}
          />
        </div>
        {addItemDropdownOpen && (
          <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-800">
            <AddItemDropdown
              sectionId={section.id}
              onAddItem={onAddItem}
              onClose={onCloseAddItem}
            />
          </div>
        )}
        {sectionItems.length > 0 ? (
          <div>
            {sectionItems.map((li) => (
              <ListItemRow
                key={li.id}
                listItem={li}
                displayWeightUnit={displayWeightUnit}
                onTogglePacked={onTogglePacked}
                onUpdateQuantity={onUpdateQuantity}
                onRemove={onRemoveItem}
                dragDisabled
              />
            ))}
          </div>
        ) : (
          !addItemDropdownOpen && (
            <div className="px-4 py-3 text-sm text-gray-400 dark:text-gray-500 text-center">
              No items yet
            </div>
          )
        )}
      </div>
    </div>
  );
}
