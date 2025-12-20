import { cn } from "@/lib/utils";

interface DivisionBadgeProps {
  division: "FBS" | "FCS" | "D2" | "D3" | "all";
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

const divisionConfig = {
  FBS: {
    label: "FBS",
    bgColor: "bg-blue-100",
    textColor: "text-blue-700",
    borderColor: "border-blue-200",
    icon: "🏈",
  },
  FCS: {
    label: "FCS",
    bgColor: "bg-green-100",
    textColor: "text-green-700",
    borderColor: "border-green-200",
    logoSrc: "/attached_assets/fcs_logo_1766196374748.png",
  },
  D2: {
    label: "Division II",
    bgColor: "bg-purple-100",
    textColor: "text-purple-700",
    borderColor: "border-purple-200",
    logoSrc: "/attached_assets/d2_1766196740571.png",
  },
  D3: {
    label: "Division III",
    bgColor: "bg-orange-100",
    textColor: "text-orange-700",
    borderColor: "border-orange-200",
    logoSrc: "/attached_assets/d3_1766196740572.png",
  },
  all: {
    label: "All",
    bgColor: "bg-gray-100",
    textColor: "text-gray-700",
    borderColor: "border-gray-200",
    logoSrc: "/attached_assets/ncaa__1766196374749.png",
  },
};

const sizeClasses = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
};

const textSizeClasses = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
};

const paddingClasses = {
  sm: "px-2 py-0.5",
  md: "px-2.5 py-1",
  lg: "px-3 py-1.5",
};

export function DivisionBadge({
  division,
  size = "md",
  showLabel = true,
  className,
}: DivisionBadgeProps) {
  const config = divisionConfig[division];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium border",
        config.bgColor,
        config.textColor,
        config.borderColor,
        paddingClasses[size],
        textSizeClasses[size],
        className
      )}
    >
      {config.logoSrc ? (
        <img
          src={config.logoSrc}
          alt={`${config.label} logo`}
          className={cn("object-contain rounded-sm", sizeClasses[size])}
        />
      ) : (
        <span>{config.icon}</span>
      )}
      {showLabel && <span>{config.label}</span>}
    </span>
  );
}

export { divisionConfig };
