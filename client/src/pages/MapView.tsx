import { useState } from "react";
import Layout from "@/components/Layout";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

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

function getColorByCount(count: number): string {
  if (count === 0) return "#E5E7EB";
  if (count <= 5) return "#D1FAE5";
  if (count <= 15) return "#6EE7B7";
  if (count <= 30) return "#10B981";
  if (count <= 50) return "#059669";
  return "#047857";
}

function getTextColor(count: number): string {
  if (count <= 15) return "#1F2937";
  return "#FFFFFF";
}

export default function MapView() {
  const [hoveredState, setHoveredState] = useState<string | null>(null);

  const { data: stateData, isLoading } = useQuery({
    queryKey: ["/api/coaches/by-state"],
    queryFn: async () => {
      const res = await fetch("/api/coaches/by-state", { credentials: "include" });
      return res.json();
    },
  });

  const stateCounts: Record<string, number> = stateData?.stateCounts || {};
  const totalCoaches = Object.values(stateCounts).reduce((sum: number, count: any) => sum + (count || 0), 0);

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-heading font-bold">Coach Map</h1>
            <p className="text-muted-foreground">
              {totalCoaches.toLocaleString()} coaches across the United States
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border p-6 shadow-sm">
          <div className="relative">
            <svg viewBox="0 0 800 500" className="w-full h-auto">
              {Object.entries(STATE_COORDS).map(([state, coords]) => {
                const count = stateCounts[state] || stateCounts[coords.abbr] || 0;
                const isHovered = hoveredState === state;
                
                return (
                  <g
                    key={state}
                    onMouseEnter={() => setHoveredState(state)}
                    onMouseLeave={() => setHoveredState(null)}
                    className="cursor-pointer transition-all"
                  >
                    <circle
                      cx={coords.x}
                      cy={coords.y}
                      r={isHovered ? 28 : 24}
                      fill={getColorByCount(count)}
                      stroke={isHovered ? "#D4A843" : "#9CA3AF"}
                      strokeWidth={isHovered ? 3 : 1}
                      className="transition-all duration-200"
                    />
                    <text
                      x={coords.x}
                      y={coords.y - 5}
                      textAnchor="middle"
                      fill={getTextColor(count)}
                      fontSize="10"
                      fontWeight="bold"
                    >
                      {coords.abbr}
                    </text>
                    <text
                      x={coords.x}
                      y={coords.y + 8}
                      textAnchor="middle"
                      fill={getTextColor(count)}
                      fontSize="9"
                    >
                      {count}
                    </text>
                  </g>
                );
              })}
            </svg>

            {hoveredState && (
              <div className="absolute top-4 right-4 bg-gray-900 text-white px-4 py-2 rounded-lg shadow-lg">
                <p className="font-bold">{hoveredState}</p>
                <p className="text-sm text-gray-300">
                  {stateCounts[hoveredState] || stateCounts[STATE_COORDS[hoveredState]?.abbr] || 0} coaches
                </p>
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
      </div>
    </Layout>
  );
}
