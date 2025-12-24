import { cn } from "@/lib/utils";

interface DivisionBadgeProps {
  division: string;
  className?: string;
}

export function DivisionBadge({ division, className }: DivisionBadgeProps) {
  const normalizedDiv = division?.toLowerCase().replace(/\s+/g, "") || "";
  
  let divClass = "fbs";
  if (normalizedDiv.includes("fcs") || normalizedDiv.includes("i-aa")) divClass = "fcs";
  else if (normalizedDiv.includes("d2") || normalizedDiv.includes("ii")) divClass = "d2";
  else if (normalizedDiv.includes("d3") || normalizedDiv.includes("iii") || normalizedDiv.includes("naia") || normalizedDiv.includes("juco")) divClass = "d3";
  
  return (
    <span
      className={cn("division-badge", divClass, className)}
      data-testid={`division-badge-${division}`}
    >
      {division || "FBS"}
    </span>
  );
}

export default DivisionBadge;
