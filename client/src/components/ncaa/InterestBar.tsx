import { cn } from "@/lib/utils";
import { Heart } from "lucide-react";

interface InterestBarProps {
  percentage: number;
  className?: string;
  showIcon?: boolean;
}

export function InterestBar({ percentage, className, showIcon = true }: InterestBarProps) {
  const getColor = (pct: number) => {
    if (pct >= 80) return "green";
    if (pct >= 50) return "gold";
    return "purple";
  };

  const color = getColor(percentage);

  return (
    <div className={cn("flex items-center gap-3", className)} data-testid="interest-bar">
      {showIcon && <Heart className="h-4 w-4 text-muted-foreground" />}
      <span className="text-xs text-muted-foreground whitespace-nowrap">Interest Level</span>
      <div className="flex-1 progress-bar-ncaa">
        <div 
          className={cn("progress-bar-ncaa-fill", color)}
          style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
        />
      </div>
      <span className={cn(
        "text-sm font-bold",
        color === "green" && "text-green-400",
        color === "gold" && "text-yellow-400",
        color === "purple" && "text-purple-400"
      )}>
        {percentage}%
      </span>
    </div>
  );
}

export default InterestBar;
