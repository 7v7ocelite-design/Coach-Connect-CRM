import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FilterDropdownProps {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function FilterDropdown({ 
  value, 
  options, 
  onChange, 
  placeholder = "Select...",
  className 
}: FilterDropdownProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger 
        className={cn(
          "bg-[#242B33] border-[#2D353F] text-gray-300 hover:border-gray-500 transition-colors",
          "focus:ring-[#D4A843] focus:ring-1 focus:border-[#D4A843]",
          "min-w-[140px]",
          className
        )}
        data-testid={`dropdown-${placeholder.replace(/\s+/g, '-').toLowerCase()}`}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="bg-[#1A1F26] border-[#2D353F]">
        {options.map((option) => (
          <SelectItem 
            key={option} 
            value={option || "_all"}
            className="text-gray-300 hover:bg-[#242B33] focus:bg-[#242B33] focus:text-white"
          >
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
