import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, MapPin, Users, X, ExternalLink, Lock, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Coach } from "@shared/schema";

const STATE_COORDS: Record<string, { x: number; y: number; abbr: string }> = {
  "Alabama": { x: 580, y: 340, abbr: "AL" },
  "Alaska": { x: 150, y: 450, abbr: "AK" },
  "Arizona": { x: 200, y: 300, abbr: "AZ" },
  "Arkansas": { x: 500, y: 300, abbr: "AR" },
  "California": { x: 100, y: 250, abbr: "CA" },
  "Colorado": { x: 280, y: 240, abbr: "CO" },
  "Connecticut": { x: 720, y: 160, abbr: "CT" },
  "Delaware": { x: 700, y: 200, abbr: "DE" },
  "Florida": { x: 640, y: 400, abbr: "FL" },
  "Georgia": { x: 620, y: 340, abbr: "GA" },
  "Hawaii": { x: 250, y: 450, abbr: "HI" },
  "Idaho": { x: 180, y: 140, abbr: "ID" },
  "Illinois": { x: 530, y: 220, abbr: "IL" },
  "Indiana": { x: 560, y: 220, abbr: "IN" },
  "Iowa": { x: 470, y: 190, abbr: "IA" },
  "Kansas": { x: 380, y: 250, abbr: "KS" },
  "Kentucky": { x: 580, y: 260, abbr: "KY" },
  "Louisiana": { x: 500, y: 380, abbr: "LA" },
  "Maine": { x: 750, y: 100, abbr: "ME" },
  "Maryland": { x: 680, y: 210, abbr: "MD" },
  "Massachusetts": { x: 730, y: 140, abbr: "MA" },
  "Michigan": { x: 560, y: 160, abbr: "MI" },
  "Minnesota": { x: 450, y: 130, abbr: "MN" },
  "Mississippi": { x: 540, y: 340, abbr: "MS" },
  "Missouri": { x: 480, y: 260, abbr: "MO" },
  "Montana": { x: 230, y: 100, abbr: "MT" },
  "Nebraska": { x: 370, y: 200, abbr: "NE" },
  "Nevada": { x: 150, y: 220, abbr: "NV" },
  "New Hampshire": { x: 735, y: 120, abbr: "NH" },
  "New Jersey": { x: 705, y: 185, abbr: "NJ" },
  "New Mexico": { x: 270, y: 320, abbr: "NM" },
  "New York": { x: 680, y: 150, abbr: "NY" },
  "North Carolina": { x: 660, y: 280, abbr: "NC" },
  "North Dakota": { x: 370, y: 110, abbr: "ND" },
  "Ohio": { x: 600, y: 210, abbr: "OH" },
  "Oklahoma": { x: 400, y: 300, abbr: "OK" },
  "Oregon": { x: 120, y: 130, abbr: "OR" },
  "Pennsylvania": { x: 660, y: 180, abbr: "PA" },
  "Rhode Island": { x: 735, y: 155, abbr: "RI" },
  "South Carolina": { x: 650, y: 310, abbr: "SC" },
  "South Dakota": { x: 370, y: 150, abbr: "SD" },
  "Tennessee": { x: 570, y: 290, abbr: "TN" },
  "Texas": { x: 370, y: 380, abbr: "TX" },
  "Utah": { x: 210, y: 220, abbr: "UT" },
  "Vermont": { x: 715, y: 115, abbr: "VT" },
  "Virginia": { x: 660, y: 240, abbr: "VA" },
  "Washington": { x: 130, y: 80, abbr: "WA" },
  "West Virginia": { x: 630, y: 230, abbr: "WV" },
  "Wisconsin": { x: 500, y: 150, abbr: "WI" },
  "Wyoming": { x: 270, y: 170, abbr: "WY" },
};

const ABBR_TO_STATE: Record<string, string> = Object.fromEntries(
  Object.entries(STATE_COORDS).map(([state, { abbr }]) => [abbr, state])
);

function getColorByCount(count: number, isSelected: boolean): string {
  if (isSelected) return "#D4A843";
  if (count === 0) return "#E5E7EB";
  if (count <= 5) return "#D1FAE5";
  if (count <= 15) return "#6EE7B7";
  if (count <= 30) return "#10B981";
  if (count <= 50) return "#059669";
  return "#047857";
}

function getTextColor(count: number, isSelected: boolean): string {
  if (isSelected) return "#1F2937";
  if (count <= 15) return "#1F2937";
  return "#FFFFFF";
}

interface SchoolMapViewProps {
  onSelectState: (stateAbbr: string) => void;
  currentStateFilter?: string;
  isPremium?: boolean;
  onShowUpgradeModal?: () => void;
}

export default function SchoolMapView({ onSelectState, currentStateFilter, isPremium = true, onShowUpgradeModal }: SchoolMapViewProps) {
  const [hoveredState, setHoveredState] = useState<string | null>(null);
  const [selectedState, setSelectedState] = useState<string | null>(
    currentStateFilter ? ABBR_TO_STATE[currentStateFilter] || null : null
  );

  useEffect(() => {
    if (currentStateFilter) {
      setSelectedState(ABBR_TO_STATE[currentStateFilter] || null);
    } else {
      setSelectedState(null);
    }
  }, [currentStateFilter]);

  const { data: stateData, isLoading } = useQuery({
    queryKey: ["/api/coaches/by-state"],
    queryFn: async () => {
      const res = await fetch("/api/coaches/by-state", { credentials: "include" });
      return res.json();
    },
  });

  const { data: stateCoaches, isLoading: coachesLoading } = useQuery({
    queryKey: ["/api/coaches", { state: selectedState }],
    queryFn: async () => {
      if (!selectedState) return [];
      const abbr = STATE_COORDS[selectedState]?.abbr || selectedState;
      const res = await fetch(`/api/coaches?state=${encodeURIComponent(abbr)}`, { credentials: "include" });
      return res.json();
    },
    enabled: !!selectedState,
  });

  const stateCounts: Record<string, number> = stateData?.stateCounts || {};
  const totalCoaches = Object.values(stateCounts).reduce((sum: number, count: any) => sum + (count || 0), 0);

  const handleStateClick = (state: string) => {
    if (!isPremium) {
      onShowUpgradeModal?.();
      return;
    }
    const newSelection = selectedState === state ? null : state;
    setSelectedState(newSelection);
    if (newSelection) {
      const abbr = STATE_COORDS[newSelection]?.abbr;
      if (abbr) onSelectState(abbr);
    } else {
      onSelectState("");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const selectedAbbr = selectedState ? STATE_COORDS[selectedState]?.abbr : null;
  const coaches: Coach[] = stateCoaches?.coaches || stateCoaches || [];

  const sortedStates = useMemo(() => {
    return Object.entries(STATE_COORDS)
      .map(([state, coords]) => ({
        state,
        coords,
        count: stateCounts[state] || stateCounts[coords.abbr] || 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [stateCounts]);

  const visibleStates = isPremium ? sortedStates : sortedStates.slice(0, 5);
  const hiddenStatesCount = isPremium ? 0 : sortedStates.length - 5;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-white rounded-xl border p-6 shadow-sm">
        <div className="text-sm text-muted-foreground mb-4">
          {isPremium ? (
            <>{totalCoaches.toLocaleString()} coaches across the United States</>
          ) : (
            <>Showing top 5 states &middot; <button onClick={() => onShowUpgradeModal?.()} className="text-primary underline">Upgrade for full map</button></>
          )}
        </div>
        <div className="relative">
          <svg viewBox="0 0 800 500" className="w-full h-auto">
            <path
              d="M 100 80 L 130 70 L 180 90 L 230 85 L 280 95 L 330 90 L 380 95 L 430 90 L 480 95 L 530 85 L 580 90 L 630 95 L 680 100 L 720 110 L 750 120 L 755 140 L 745 160 L 730 180 L 720 200 L 705 220 L 700 240 L 690 260 L 680 280 L 670 300 L 660 320 L 650 340 L 660 360 L 650 380 L 640 400 L 620 420 L 580 430 L 540 420 L 500 410 L 480 400 L 460 380 L 420 400 L 380 420 L 340 400 L 300 380 L 260 360 L 220 340 L 180 320 L 140 300 L 100 280 L 80 260 L 70 230 L 80 200 L 90 170 L 85 140 L 90 110 Z"
              fill="none"
              stroke="#E5E7EB"
              strokeWidth="2"
              strokeDasharray="4,4"
              opacity="0.6"
            />
            {visibleStates.map(({ state, coords, count }) => {
              const isHovered = hoveredState === state;
              const isSelected = selectedState === state;
              
              return (
                <g
                  key={state}
                  onMouseEnter={() => setHoveredState(state)}
                  onMouseLeave={() => setHoveredState(null)}
                  onClick={() => handleStateClick(state)}
                  className="cursor-pointer transition-all"
                  data-testid={`map-state-${coords.abbr}`}
                >
                  <circle
                    cx={coords.x}
                    cy={coords.y}
                    r={isSelected ? 30 : isHovered ? 28 : 24}
                    fill={getColorByCount(count, isSelected)}
                    stroke={isSelected ? "#B8860B" : isHovered ? "#D4A843" : "#9CA3AF"}
                    strokeWidth={isSelected ? 4 : isHovered ? 3 : 1}
                    className="transition-all duration-200"
                  />
                  <text
                    x={coords.x}
                    y={coords.y - 5}
                    textAnchor="middle"
                    fill={getTextColor(count, isSelected)}
                    fontSize="10"
                    fontWeight="bold"
                  >
                    {coords.abbr}
                  </text>
                  <text
                    x={coords.x}
                    y={coords.y + 8}
                    textAnchor="middle"
                    fill={getTextColor(count, isSelected)}
                    fontSize="9"
                  >
                    {count}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredState && !selectedState && (
            <div className="absolute top-4 right-4 bg-gray-900 text-white px-4 py-2 rounded-lg shadow-lg">
              <p className="font-bold">{hoveredState}</p>
              <p className="text-sm text-gray-300">
                {stateCounts[hoveredState] || stateCounts[STATE_COORDS[hoveredState]?.abbr] || 0} coaches
              </p>
              <p className="text-xs text-gray-400 mt-1">Click to filter</p>
            </div>
          )}

          {!isPremium && hiddenStatesCount > 0 && (
            <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-sm p-4 rounded-lg shadow-lg border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-gray-500" />
                  <p className="text-sm text-gray-700">
                    Showing 5 of {sortedStates.length} states
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => onShowUpgradeModal?.()}
                  className="bg-yellow-500 hover:bg-yellow-600 text-black font-semibold"
                  data-testid="button-upgrade-map"
                >
                  <Crown className="h-4 w-4 mr-1" /> Upgrade to see all
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-4 flex-wrap">
          <span className="text-sm text-gray-500">Coach Count:</span>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: "#E5E7EB" }} />
            <span className="text-xs">0</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: "#D1FAE5" }} />
            <span className="text-xs">1-5</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: "#6EE7B7" }} />
            <span className="text-xs">6-15</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: "#10B981" }} />
            <span className="text-xs">16-30</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: "#059669" }} />
            <span className="text-xs">31-50</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded" style={{ backgroundColor: "#047857" }} />
            <span className="text-xs">50+</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
        {selectedState ? (
          <div className="h-full flex flex-col">
            <div className="p-4 border-b bg-gray-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                <h2 className="font-bold text-lg">{selectedState}</h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setSelectedState(null);
                  onSelectState("");
                }}
                data-testid="button-close-state-panel"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="p-4 border-b">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  {coaches.length} coaches in {selectedState}
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto max-h-[400px]">
              {coachesLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : coaches.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">
                  No coaches found in {selectedState}
                </div>
              ) : (
                <div className="divide-y">
                  {coaches.slice(0, 15).map((coach: Coach) => (
                    <div
                      key={coach.id}
                      className="p-3 hover:bg-gray-50 transition-colors"
                      data-testid={`map-coach-preview-${coach.id}`}
                    >
                      <p className="font-medium text-sm">{`${coach.firstName} ${coach.lastName}`}</p>
                      <p className="text-xs text-muted-foreground">{coach.schoolName}</p>
                      <p className="text-xs text-muted-foreground">{coach.positionTitle}</p>
                    </div>
                  ))}
                  {coaches.length > 15 && (
                    <div className="p-3 text-center text-sm text-muted-foreground">
                      +{coaches.length - 15} more coaches
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center min-h-[300px]">
            <MapPin className="h-12 w-12 text-gray-300 mb-4" />
            <h3 className="font-medium text-gray-700">Select a State</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Click on any state to filter coaches by location
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
