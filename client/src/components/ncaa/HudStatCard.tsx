import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface HudStatCardProps {
  icon: LucideIcon;
  value: string | number;
  label: string;
  sublabel?: string;
  color?: "green" | "gold" | "purple" | "blue";
  className?: string;
}

export function HudStatCard({ 
  icon: Icon, 
  value, 
  label, 
  sublabel, 
  color = "green",
  className 
}: HudStatCardProps) {
  const iconColorClasses = {
    green: "text-green-400",
    gold: "text-yellow-400",
    purple: "text-purple-400",
    blue: "text-cyan-400",
  };

  const valueColorClasses = {
    green: "text-green-400",
    gold: "text-yellow-400",
    purple: "text-purple-400",
    blue: "text-cyan-400",
  };

  return (
    <div className={cn("hud-stat-card", color, className)} data-testid={`hud-stat-${label.toLowerCase().replace(/\s+/g, '-')}`}>
      <Icon className={cn("h-5 w-5 mb-2", iconColorClasses[color])} />
      <p className={cn("text-3xl font-heading font-bold", valueColorClasses[color])}>
        {value}
      </p>
      <p className="text-sm text-foreground/80 font-medium">{label}</p>
      {sublabel && (
        <p className="text-xs text-muted-foreground mt-1">{sublabel}</p>
      )}
    </div>
  );
}

export default HudStatCard;
