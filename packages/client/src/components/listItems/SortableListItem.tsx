import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ListItem, WeightUnit } from 'shared';
import { ListItemRow } from './ListItemRow.js';

interface SortableListItemProps {
  listItem: ListItem;
  displayWeightUnit: WeightUnit;
  onTogglePacked: (listItemId: number) => void;
  onUpdateQuantity: (listItemId: number, quantity: number) => void;
  onRemove: (listItemId: number) => void;
  dragDisabled?: boolean;
}

export function SortableListItem({
  listItem,
  displayWeightUnit,
  onTogglePacked,
  onUpdateQuantity,
  onRemove,
  dragDisabled,
}: SortableListItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: String(listItem.id), disabled: dragDisabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <ListItemRow
        listItem={listItem}
        displayWeightUnit={displayWeightUnit}
        onTogglePacked={onTogglePacked}
        onUpdateQuantity={onUpdateQuantity}
        onRemove={onRemove}
        dragHandleProps={dragDisabled ? undefined : listeners}
        isDragging={isDragging}
        dragDisabled={dragDisabled}
      />
    </div>
  );
}
