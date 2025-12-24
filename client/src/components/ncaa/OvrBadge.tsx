import { cn } from "@/lib/utils";

interface OvrBadgeProps {
  rating: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function getOvrTier(rating: number): "elite" | "star" | "solid" | "prospect" {
  if (rating >= 90) return "elite";
  if (rating >= 80) return "star";
  if (rating >= 70) return "solid";
  return "prospect";
}

export function OvrBadge({ rating, size = "md", className }: OvrBadgeProps) {
  const tier = getOvrTier(rating);
  
  const sizeClasses = {
    sm: "w-10 h-10 text-sm",
    md: "w-14 h-14 text-xl",
    lg: "w-20 h-20 text-3xl",
  };

  return (
    <div
      className={cn(
        "ovr-badge",
        `ovr-${tier}`,
        sizeClasses[size],
        className
      )}
      data-testid="ovr-badge"
    >
      <span className="relative z-10">{rating}</span>
      <span className="absolute -bottom-0.5 text-[8px] font-sans uppercase tracking-wider opacity-80">
        OVR
      </span>
    </div>
  );
}

export default OvrBadge;
