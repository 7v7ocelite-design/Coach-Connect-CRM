import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface HeaderStatPillProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  color?: 'blue' | 'coral' | 'green' | 'gold' | 'purple';
  className?: string;
}

const colorConfig = {
  blue: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  coral: 'bg-red-500/20 text-red-400 border-red-500/30',
  green: 'bg-green-500/20 text-green-400 border-green-500/30',
  gold: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  purple: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
};

export function HeaderStatPill({ icon, label, value, color = 'blue', className }: HeaderStatPillProps) {
  return (
    <div className={cn(
      "flex items-center gap-2 px-4 py-2 rounded-full border",
      colorConfig[color],
      className
    )}>
      {icon}
      <span className="text-xs uppercase tracking-wide hidden sm:inline">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  );
}
