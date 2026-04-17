import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ListSection } from 'shared';
import { SectionHeader } from './SectionHeader.js';

interface SortableSectionProps {
  section: ListSection;
  itemCount: number;
  onRename: (name: string) => void;
  onDelete: () => void;
}

export function SortableSection({ section, itemCount, onRename, onDelete }: SortableSectionProps) {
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
            onRename={onRename}
            onDelete={onDelete}
            dragHandleProps={listeners}
            isDragging={isDragging}
          />
        </div>
        {/* Items will be rendered here in Phase 5a */}
        {itemCount === 0 && (
          <div className="px-4 py-3 text-sm text-gray-400 dark:text-gray-500 text-center">
            No items yet
          </div>
        )}
      </div>
    </div>
  );
}
