import type { ListItem, WeightUnit } from 'shared';
import { ListItemRow } from './ListItemRow.js';

interface DragOverlayItemProps {
  listItem: ListItem;
  displayWeightUnit: WeightUnit;
}

export function DragOverlayItem({ listItem, displayWeightUnit }: DragOverlayItemProps) {
  return (
    <div className="opacity-90 shadow-lg rounded-lg border border-emerald-500 bg-white dark:bg-gray-900">
      <ListItemRow
        listItem={listItem}
        displayWeightUnit={displayWeightUnit}
        onTogglePacked={() => {}}
        onUpdateQuantity={() => {}}
        onRemove={() => {}}
        dragDisabled
      />
    </div>
  );
}
