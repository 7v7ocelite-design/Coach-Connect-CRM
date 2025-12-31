import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  School,
  Search,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Loader2,
  ArrowLeft,
  Target,
  TrendingUp,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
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

function PositionCard({ group }: { group: PositionGroup }) {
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
                    <Target className="h-3 w-3 mr-1" />
                    OPPORTUNITY
                  </Badge>
                )}
              </div>
              <div className="text-sm text-gray-500">
                {group.players.length} player{group.players.length !== 1 ? 's' : ''} on depth chart
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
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

export default function DepthCharts() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSchool, setSelectedSchool] = useState<string | null>(null);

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

  if (selectedSchool) {
    return (
      <Layout>
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => setSelectedSchool(null)} data-testid="btn-back-schools">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Schools
            </Button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-heading font-bold text-gray-900 flex items-center gap-3">
                <School className="h-8 w-8 text-primary" />
                {selectedSchool}
              </h1>
              <p className="text-gray-600 mt-1">
                Roster depth analysis - {positionGroups.length} positions tracked
              </p>
            </div>
            {thinPositions.length > 0 && (
              <Badge className="bg-amber-500 text-white px-3 py-1">
                <TrendingUp className="h-4 w-4 mr-1" />
                {thinPositions.length} Opportunity Position{thinPositions.length !== 1 ? 's' : ''}
              </Badge>
            )}
          </div>

          {depthChartLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : positionGroups.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <Users className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-700 mb-2">No Depth Chart Data</h3>
                <p className="text-gray-500">
                  No depth chart information available for this school yet.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-8">
              {thinPositions.length > 0 && (
                <Card className="border-amber-400 bg-amber-50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-amber-800">
                      <Target className="h-5 w-5" />
                      Opportunity Positions (Thin Depth)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-amber-700 mb-4">
                      These positions have fewer players on the depth chart, potentially meaning more playing time opportunities.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {thinPositions.map(group => (
                        <Badge
                          key={group.position}
                          className="bg-amber-500 text-white px-3 py-1"
                        >
                          {group.position} ({group.players.length} player{group.players.length !== 1 ? 's' : ''})
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {offenseGroups.length > 0 && (
                <div>
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">Offense</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {offenseGroups.map(group => (
                      <PositionCard key={group.position} group={group} />
                    ))}
                  </div>
                </div>
              )}

              {defenseGroups.length > 0 && (
                <div>
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">Defense</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {defenseGroups.map(group => (
                      <PositionCard key={group.position} group={group} />
                    ))}
                  </div>
                </div>
              )}

              {specialGroups.length > 0 && (
                <div>
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">Special Teams</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {specialGroups.map(group => (
                      <PositionCard key={group.position} group={group} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading font-bold text-gray-900 flex items-center gap-3">
              <Users className="h-8 w-8 text-primary" />
              Depth Charts
            </h1>
            <p className="text-gray-600 mt-1">
              Find opportunities by viewing roster depth at different schools
            </p>
          </div>
          <Badge className="bg-primary text-white px-3 py-1">
            {schools.length} Schools
          </Badge>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="flex gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search schools..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-schools"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {schoolsLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredSchools.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <School className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-700 mb-2">No Schools Found</h3>
              <p className="text-gray-500">
                {schools.length === 0 
                  ? "Depth chart data is being collected. Check back soon!"
                  : "No schools match your search."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSchools.map((school) => (
              <Card 
                key={school.school} 
                className="cursor-pointer hover:shadow-lg transition-all hover:border-primary"
                onClick={() => setSelectedSchool(school.school)}
                data-testid={`card-school-${school.school}`}
              >
                <CardContent className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-primary text-white flex items-center justify-center">
                      <School className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{school.school}</h3>
                      <p className="text-sm text-gray-500">View roster depth</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
