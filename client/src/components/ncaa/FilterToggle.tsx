import { cn } from "@/lib/utils";

interface FilterToggleProps {
  active: boolean;
  onChange: () => void;
  label: string;
  accentColor?: 'green' | 'gold' | 'blue' | 'purple';
  className?: string;
}

const accentColors = {
  green: {
    active: 'bg-green-500/20 border-green-500 text-green-400',
    dot: 'bg-green-500',
  },
  gold: {
    active: 'bg-amber-500/20 border-amber-500 text-amber-400',
    dot: 'bg-amber-500',
  },
  blue: {
    active: 'bg-blue-500/20 border-blue-500 text-blue-400',
    dot: 'bg-blue-500',
  },
  purple: {
    active: 'bg-purple-500/20 border-purple-500 text-purple-400',
    dot: 'bg-purple-500',
  },
};

export function FilterToggle({ 
  active, 
  onChange, 
  label, 
  accentColor = 'green',
  className 
}: FilterToggleProps) {
  const colors = accentColors[accentColor];
  
  return (
    <button
      onClick={onChange}
      className={cn(
        "flex items-center gap-2 px-4 py-2 rounded-lg border transition-all text-sm font-medium",
        active 
          ? colors.active
          : "bg-[#242B33] border-[#2D353F] text-gray-400 hover:text-white hover:border-gray-500",
        className
      )}
      data-testid={`toggle-${label.replace(/\s+/g, '-').toLowerCase()}`}
    >
      <div className={cn(
        "w-2 h-2 rounded-full transition-colors",
        active ? colors.dot : "bg-gray-500"
      )} />
      {label}
    </button>
  );
}
