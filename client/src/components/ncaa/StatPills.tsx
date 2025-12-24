import { cn } from "@/lib/utils";

interface Stat {
  label: string;
  value: string | number;
}

interface StatPillsProps {
  stats: Stat[];
  className?: string;
}

export function StatPills({ stats, className }: StatPillsProps) {
  return (
    <div className={cn("flex gap-2", className)} data-testid="stat-pills">
      {stats.map((stat, i) => (
        <div key={i} className="stat-pill">
          <div className="stat-pill-label">{stat.label}</div>
          <div className="stat-pill-value">{stat.value}</div>
        </div>
      ))}
    </div>
  );
}

export default StatPills;
