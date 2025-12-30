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
  const borderColors = {
    green: "#2D6A4F",
    gold: "#D4A843",
    purple: "#8B5CF6",
    blue: "#0EA5E9",
  };

  const iconBgColors = {
    green: "bg-[#2D6A4F]/10",
    gold: "bg-[#D4A843]/10",
    purple: "bg-purple-100",
    blue: "bg-blue-100",
  };

  const iconColors = {
    green: "text-[#2D6A4F]",
    gold: "text-[#D4A843]",
    purple: "text-purple-600",
    blue: "text-blue-600",
  };

  const valueColors = {
    green: "text-[#2D6A4F]",
    gold: "text-[#D4A843]",
    purple: "text-purple-600",
    blue: "text-blue-600",
  };

  return (
    <div 
      className={cn(
        "relative bg-white rounded-lg p-5 shadow-sm border border-gray-100 overflow-hidden",
        className
      )} 
      style={{ borderTop: `3px solid ${borderColors[color]}` }}
      data-testid={`hud-stat-${label.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center mb-3", iconBgColors[color])}>
        <Icon className={cn("h-5 w-5", iconColors[color])} />
      </div>
      <p className={cn("text-3xl font-heading font-bold", valueColors[color])}>
        {value}
      </p>
      <p className="text-sm text-gray-800 font-medium">{label}</p>
      {sublabel && (
        <p className="text-xs text-gray-500 mt-1">{sublabel}</p>
      )}
    </div>
  );
}

export default HudStatCard;
