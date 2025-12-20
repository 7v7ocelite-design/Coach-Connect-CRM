import { cn } from "@/lib/utils";

export type DivisionFilter = "all" | "fbs" | "fcs" | "d2" | "d3";

interface DivisionTabsProps {
  activeTab: DivisionFilter;
  onTabChange: (tab: DivisionFilter) => void;
  className?: string;
}

interface TabConfig {
  id: DivisionFilter;
  label: string;
  logo?: string;
  icon?: string;
  activeClass: string;
  inactiveClass: string;
}

const tabs: TabConfig[] = [
  {
    id: "all",
    label: "All News",
    logo: "/attached_assets/ncaa__1766200320259.png",
    activeClass: "bg-gray-900 text-white",
    inactiveClass: "bg-gray-100 text-gray-700 hover:bg-gray-200",
  },
  {
    id: "fbs",
    label: "FBS",
    logo: "/attached_assets/ncaa__1766200320259.png",
    activeClass: "bg-blue-600 text-white",
    inactiveClass: "bg-blue-50 text-blue-700 hover:bg-blue-100",
  },
  {
    id: "fcs",
    label: "FCS",
    logo: "/attached_assets/fcs_logo_1766200320258.png",
    activeClass: "bg-green-600 text-white",
    inactiveClass: "bg-green-50 text-green-700 hover:bg-green-100",
  },
  {
    id: "d2",
    label: "Division II",
    logo: "/attached_assets/d2_1766200320257.png",
    activeClass: "bg-purple-600 text-white",
    inactiveClass: "bg-purple-50 text-purple-700 hover:bg-purple-100",
  },
  {
    id: "d3",
    label: "Division III",
    logo: "/attached_assets/d3_1766200320258.png",
    activeClass: "bg-orange-600 text-white",
    inactiveClass: "bg-orange-50 text-orange-700 hover:bg-orange-100",
  },
];

export function DivisionTabs({ activeTab, onTabChange, className }: DivisionTabsProps) {
  return (
    <div className={cn("flex gap-2 flex-wrap", className)}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={cn(
            "px-4 py-2 rounded-full font-medium transition-all duration-200 flex items-center gap-2",
            activeTab === tab.id ? tab.activeClass : tab.inactiveClass
          )}
          data-testid={`tab-${tab.id}`}
        >
          {tab.logo ? (
            <img 
              src={tab.logo} 
              alt={`${tab.label} logo`} 
              className="h-5 w-5 object-contain rounded-sm"
            />
          ) : (
            <span>{tab.icon}</span>
          )}
          <span>{tab.label}</span>
        </button>
      ))}
    </div>
  );
}
