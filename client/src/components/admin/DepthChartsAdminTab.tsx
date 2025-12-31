import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  School,
  Search,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Loader2,
  ArrowLeft,
  Target,
  ExternalLink,
  RefreshCw,
  BarChart3,
  Users,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

type DepthChartPlayer = {
  id: string;
  school: string;
  position: string;
  playerName: string;
  depthPosition: number | null;
  isTransfer: boolean | null;
  isFreshman: boolean | null;
  sourceUrl: string | null;
  scrapedAt: string | null;
};

type PositionGroup = {
  position: string;
  players: DepthChartPlayer[];
  isThin: boolean;
};

function getPositionClass(position: string): string {
  const offensePositions = ["QB", "RB", "WR", "TE", "OL", "OT", "OG", "C", "LT", "RT", "LG", "RG", "FB"];
  const defensePositions = ["DE", "DT", "LB", "CB", "S", "EDGE", "NT", "OLB", "ILB", "MLB", "FS", "SS"];
  const specialTeams = ["K", "P", "LS", "KR", "PR"];
  
  const pos = position.toUpperCase();
  if (offensePositions.some(p => pos.includes(p))) return "offense";
  if (defensePositions.some(p => pos.includes(p))) return "defense";
  if (specialTeams.some(p => pos.includes(p))) return "special";
  return "other";
}

function PositionCard({ group, onFindCoaches }: { group: PositionGroup; onFindCoaches: (position: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  
  return (
    <Card className={`transition-all ${group.isThin ? 'border-amber-400 bg-amber-50' : ''}`}>
      <CardContent className="p-4">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => setExpanded(!expanded)}
        >
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm ${
              group.isThin ? 'bg-amber-400 text-white' : 'bg-gray-200 text-gray-700'
            }`}>
              {group.position}
            </div>
            <div>
              <div className="font-semibold flex items-center gap-2">
                {group.position}
                {group.isThin && (
                  <Badge className="bg-amber-500 text-white text-xs">
                    <AlertTriangle className="h-3 w-3 mr-1" />
                    THIN
                  </Badge>
                )}
              </div>
              <div className="text-sm text-gray-500">
                {group.players.length} player{group.players.length !== 1 ? 's' : ''}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {group.isThin && (
              <Button 
                size="sm" 
                variant="outline"
                className="border-[#2D6A4F] text-[#2D6A4F] hover:bg-[#2D6A4F] hover:text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  onFindCoaches(group.position);
                }}
              >
                <Search className="h-4 w-4 mr-1" />
                Find Coaches
              </Button>
            )}
            {expanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </div>
        </div>
        
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-4 border-t pt-4 space-y-2">
                {group.players.sort((a, b) => (a.depthPosition || 99) - (b.depthPosition || 99)).map((player, idx) => (
                  <div key={player.id} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded">
                    <div className="flex items-center gap-3">
                      <div className="w-6 h-6 rounded-full bg-gray-300 text-gray-700 flex items-center justify-center text-xs font-bold">
                        {player.depthPosition || idx + 1}
                      </div>
                      <span className="font-medium">{player.playerName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {player.isTransfer && (
                        <Badge variant="outline" className="text-xs border-blue-400 text-blue-600">Transfer</Badge>
                      )}
                      {player.isFreshman && (
                        <Badge variant="outline" className="text-xs border-green-400 text-green-600">Freshman</Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}

export default function DepthChartsAdminTab() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSchool, setSelectedSchool] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: schools = [], isLoading: schoolsLoading } = useQuery<{ school: string }[]>({
    queryKey: ["/api/depth-charts"],
    queryFn: async () => {
      const res = await fetch("/api/depth-charts", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: depthChart, isLoading: depthChartLoading } = useQuery<DepthChartPlayer[]>({
    queryKey: ["/api/depth-charts", selectedSchool],
    queryFn: async () => {
      if (!selectedSchool) return [];
      const res = await fetch(`/api/depth-charts/${encodeURIComponent(selectedSchool)}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedSchool,
  });

  const filteredSchools = schools.filter(s => 
    s.school.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const positionGroups: PositionGroup[] = depthChart ? 
    Object.entries(
      depthChart.reduce((acc, player) => {
        const pos = player.position;
        if (!acc[pos]) acc[pos] = [];
        acc[pos].push(player);
        return acc;
      }, {} as Record<string, DepthChartPlayer[]>)
    ).map(([position, players]) => ({
      position,
      players,
      isThin: players.length <= 2,
    })).sort((a, b) => {
      const aClass = getPositionClass(a.position);
      const bClass = getPositionClass(b.position);
      const order = ['offense', 'defense', 'special', 'other'];
      return order.indexOf(aClass) - order.indexOf(bClass);
    }) : [];

  const offenseGroups = positionGroups.filter(g => getPositionClass(g.position) === 'offense');
  const defenseGroups = positionGroups.filter(g => getPositionClass(g.position) === 'defense');
  const specialGroups = positionGroups.filter(g => getPositionClass(g.position) === 'special' || getPositionClass(g.position) === 'other');
  const thinPositions = positionGroups.filter(g => g.isThin);

  const handleFindCoaches = (position: string) => {
    window.open(`/database?position=${encodeURIComponent(position)}`, '_blank');
  };

  if (selectedSchool) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => setSelectedSchool(null)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Schools
          </Button>
          <Link href="/admin/depth-charts">
            <Button variant="outline" size="sm">
              <ExternalLink className="h-4 w-4 mr-2" />
              Full View
            </Button>
          </Link>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <School className="h-7 w-7 text-[#2D6A4F]" />
              {selectedSchool}
            </h2>
            <p className="text-gray-600 mt-1">
              {positionGroups.length} positions • {thinPositions.length} thin
            </p>
          </div>
          {thinPositions.length > 0 && (
            <Badge className="bg-amber-500 text-white px-3 py-1">
              <AlertTriangle className="h-4 w-4 mr-1" />
              {thinPositions.length} Thin Position{thinPositions.length !== 1 ? 's' : ''}
            </Badge>
          )}
        </div>

        {depthChartLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-[#2D6A4F]" />
          </div>
        ) : positionGroups.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Users className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-700 mb-2">No Depth Chart Data</h3>
              <p className="text-gray-500">No data available for this school yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {thinPositions.length > 0 && (
              <Card className="border-amber-400 bg-amber-50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-amber-800 text-lg">
                    <AlertTriangle className="h-5 w-5" />
                    Thin Positions (Recruiting Opportunities)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {thinPositions.map(group => (
                      <Button
                        key={group.position}
                        variant="outline"
                        size="sm"
                        className="border-amber-400 text-amber-800 hover:bg-amber-100"
                        onClick={() => handleFindCoaches(group.position)}
                      >
                        {group.position} ({group.players.length})
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...offenseGroups, ...defenseGroups, ...specialGroups].map(group => (
                <PositionCard key={group.position} group={group} onFindCoaches={handleFindCoaches} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <BarChart3 className="h-7 w-7 text-[#2D6A4F]" />
            Depth Charts
          </h2>
          <p className="text-gray-600 mt-1">
            View and manage team depth chart data from Apify scraper
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className="bg-[#2D6A4F] text-white px-3 py-1">
            {schools.length} Schools
          </Badge>
          <Link href="/admin/depth-charts">
            <Button variant="outline" size="sm">
              <ExternalLink className="h-4 w-4 mr-2" />
              Full View
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search schools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-admin-search-schools"
            />
          </div>
        </CardContent>
      </Card>

      {schoolsLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[#2D6A4F]" />
        </div>
      ) : filteredSchools.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <School className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">No Schools Found</h3>
            <p className="text-gray-500">
              {schools.length === 0 
                ? "No depth chart data has been imported from Apify yet."
                : "No schools match your search."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredSchools.map((school) => (
            <Card 
              key={school.school} 
              className="cursor-pointer hover:shadow-lg transition-all hover:border-[#2D6A4F]"
              onClick={() => setSelectedSchool(school.school)}
              data-testid={`admin-school-card-${school.school}`}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#2D6A4F] text-white flex items-center justify-center">
                    <School className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{school.school}</h3>
                    <p className="text-xs text-gray-500">Click to view</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
