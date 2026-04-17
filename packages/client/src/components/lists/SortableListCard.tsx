import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { PackingList } from 'shared';
import { ListCard } from './ListCard.js';

interface SortableListCardProps {
  list: PackingList;
  tripId: string;
}

export function SortableListCard({ list, tripId }: SortableListCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: String(list.id) });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <ListCard
        list={list}
        tripId={tripId}
        dragHandleProps={listeners}
        isDragging={isDragging}
      />
    </div>
  );
}
