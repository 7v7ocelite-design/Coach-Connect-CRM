import { cn } from "@/lib/utils";

interface DivisionBadgeProps {
  division: string;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

const divisionConfig: Record<string, { label: string; bgColor: string; textColor: string; borderColor: string; icon?: string; logoSrc?: string }> = {
  FBS: {
    label: "FBS",
    bgColor: "bg-amber-100",
    textColor: "text-amber-800",
    borderColor: "border-amber-300",
    icon: "🏈",
  },
  FCS: {
    label: "FCS",
    bgColor: "bg-blue-100",
    textColor: "text-blue-700",
    borderColor: "border-blue-200",
    logoSrc: "/attached_assets/fcs_logo_1766196374748.png",
  },
  D2: {
    label: "D2",
    bgColor: "bg-green-100",
    textColor: "text-green-700",
    borderColor: "border-green-200",
    logoSrc: "/attached_assets/d2_1766196740571.png",
  },
  D3: {
    label: "D3",
    bgColor: "bg-purple-100",
    textColor: "text-purple-700",
    borderColor: "border-purple-200",
    logoSrc: "/attached_assets/d3_1766196740572.png",
  },
  NAIA: {
    label: "NAIA",
    bgColor: "bg-red-100",
    textColor: "text-red-700",
    borderColor: "border-red-200",
    icon: "🎓",
  },
  JUCO: {
    label: "JUCO",
    bgColor: "bg-cyan-100",
    textColor: "text-cyan-700",
    borderColor: "border-cyan-200",
    icon: "📚",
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

function normalizeDivision(division: string): string {
  const upper = division?.toUpperCase() || '';
  if (upper.includes('FBS') || upper === 'NCAA I-A' || upper === 'DIVISION I-A') return 'FBS';
  if (upper.includes('FCS') || upper === 'NCAA I-AA' || upper === 'DIVISION I-AA') return 'FCS';
  if (upper.includes('II') || upper.includes('D2') || upper === 'NCAA II') return 'D2';
  if (upper.includes('III') || upper.includes('D3') || upper === 'NCAA III') return 'D3';
  if (upper.includes('NAIA')) return 'NAIA';
  if (upper.includes('JUCO') || upper.includes('JUNIOR') || upper.includes('NJCAA')) return 'JUCO';
  return upper;
}

export function DivisionBadge({
  division,
  size = "md",
  showLabel = true,
  className,
}: DivisionBadgeProps) {
  const normalizedDivision = normalizeDivision(division);
  const config = divisionConfig[normalizedDivision] || divisionConfig.all;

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
