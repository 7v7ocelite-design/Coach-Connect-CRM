import { cn } from "@/lib/utils";

interface PositionBadgeProps {
  position: string;
  className?: string;
}

const offensePositions = ["QB", "RB", "WR", "TE", "OL", "OT", "OG", "C", "FB"];
const specialPositions = ["K", "P", "LS", "ATH"];

export function getPositionType(position: string): "offense" | "defense" | "special" {
  const pos = position?.toUpperCase() || "";
  if (offensePositions.includes(pos)) return "offense";
  if (specialPositions.includes(pos)) return "special";
  return "defense";
}

export function PositionBadge({ position, className }: PositionBadgeProps) {
  const type = getPositionType(position);
  
  return (
    <span
      className={cn("position-badge", type, className)}
      data-testid={`position-badge-${position}`}
    >
      {position || "ATH"}
    </span>
  );
}

export default PositionBadge;
