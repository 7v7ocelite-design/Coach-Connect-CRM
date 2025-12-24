import { cn } from "@/lib/utils";

interface FilterChip {
  id: string;
  label: string;
}

interface FilterChipsProps {
  chips: FilterChip[];
  selected: string;
  onSelect: (id: string) => void;
  className?: string;
}

export function FilterChips({ chips, selected, onSelect, className }: FilterChipsProps) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)} data-testid="filter-chips">
      {chips.map((chip) => (
        <button
          key={chip.id}
          onClick={() => onSelect(chip.id)}
          className={cn("filter-chip", selected === chip.id && "active")}
          data-testid={`filter-chip-${chip.id}`}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}

export default FilterChips;
