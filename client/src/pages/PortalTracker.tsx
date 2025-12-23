import Layout from "@/components/Layout";
import ChatWidget from "@/components/ChatWidget";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Users, 
  RefreshCw, 
  ArrowRightLeft,
  Calendar,
  School,
  TrendingDown,
  Filter
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { useState } from "react";

interface SchoolLoss {
  school: string;
  total: number;
  positions: Record<string, number>;
}

interface PortalEntry {
  id: string;
  playerName: string;
  position: string;
  fromSchool: string;
  toSchool: string | null;
  createdAt: string;
}

interface PositionTotal {
  position: string;
  count: number;
}

interface PortalActivityData {
  schoolLosses: SchoolLoss[];
  recentEntries: PortalEntry[];
  positionTotals: PositionTotal[];
  conferences: string[];
  filters: { days: number; conference: string | null };
}

export default function PortalTracker() {
  const [days, setDays] = useState("30");
  const [conference, setConference] = useState("all");
  const [positionFilter, setPositionFilter] = useState("all");

  const { data, isLoading, refetch, dataUpdatedAt, isError } = useQuery<PortalActivityData>({
    queryKey: ["portal-activity", days, conference],
    queryFn: async () => {
      const params = new URLSearchParams({ days });
      if (conference !== "all") params.append("conference", conference);
      const res = await fetch(`/api/portal/activity?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch portal activity");
      return res.json();
    },
    refetchInterval: 1000 * 60 * 5,
  });

  const schoolLosses = data?.schoolLosses || [];
  const recentEntries = data?.recentEntries || [];
  const positionTotals = data?.positionTotals || [];
  const conferences = data?.conferences || [];

  // Filter entries by position if filter is set
  const filteredEntries = positionFilter === "all" 
    ? recentEntries 
    : recentEntries.filter(e => e.position === positionFilter);

  // Get unique positions for filter
  const positions = Array.from(new Set(recentEntries.map(e => e.position))).filter(Boolean).sort();

  return (
    <Layout>
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="text-center space-y-4 mb-8">
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 px-4 py-1">
            Live Intel
          </Badge>
          <h1 className="text-5xl font-heading font-bold">Portal Activity Tracker</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Real-time tracking of players entering the transfer portal based on verified intel.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <ArrowRightLeft className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-bold">Transfer Portal Intel</h2>
              <p className="text-sm text-muted-foreground">
                {dataUpdatedAt ? `Updated: ${format(new Date(dataUpdatedAt), "MMM d, h:mm a")}` : "Loading..."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={days} onValueChange={setDays}>
                <SelectTrigger className="w-[130px]" data-testid="select-time-range">
                  <SelectValue placeholder="Time range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="14">Last 14 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Select value={conference} onValueChange={setConference}>
              <SelectTrigger className="w-[180px]" data-testid="select-conference">
                <SelectValue placeholder="Conference" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Conferences</SelectItem>
                {conferences.map(conf => (
                  <SelectItem key={conf} value={conf}>{conf}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button 
              variant="outline" 
              onClick={() => refetch()}
              disabled={isLoading}
              data-testid="button-refresh-tracker"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {isError ? (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-8 text-center">
              <p className="text-red-600">Failed to load portal data</p>
              <Button variant="outline" className="mt-4" onClick={() => refetch()}>
                Try Again
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Tabs defaultValue="by-school" className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-6">
              <TabsTrigger value="by-school" data-testid="tab-by-school">
                <School className="h-4 w-4 mr-2" />
                By School
              </TabsTrigger>
              <TabsTrigger value="recent" data-testid="tab-recent">
                <Calendar className="h-4 w-4 mr-2" />
                Recent
              </TabsTrigger>
              <TabsTrigger value="by-position" data-testid="tab-by-position">
                <Users className="h-4 w-4 mr-2" />
                By Position
              </TabsTrigger>
            </TabsList>

            <TabsContent value="by-school">
              {isLoading ? (
                <div className="text-center py-12">
                  <RefreshCw className="h-10 w-10 animate-spin mx-auto text-primary mb-4" />
                  <p className="text-muted-foreground">Loading school data...</p>
                </div>
              ) : schoolLosses.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <TrendingDown className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                    <p className="text-muted-foreground">No portal activity in the selected time range.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {schoolLosses.map((school, i) => (
                    <Card key={school.school} className="hover:shadow-md transition-shadow" data-testid={`card-school-${i}`}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg font-semibold">{school.school}</CardTitle>
                          <Badge variant="destructive" className="text-sm">
                            -{school.total}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="flex flex-wrap gap-2">
                          {Object.entries(school.positions).map(([pos, count]) => (
                            <Badge key={pos} variant="secondary" className="text-xs">
                              {pos}: {count}
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="recent">
              <div className="mb-4">
                <Select value={positionFilter} onValueChange={setPositionFilter}>
                  <SelectTrigger className="w-[180px]" data-testid="select-position-filter">
                    <SelectValue placeholder="Filter by position" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Positions</SelectItem>
                    {positions.map(pos => (
                      <SelectItem key={pos} value={pos}>{pos}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {isLoading ? (
                <div className="text-center py-12">
                  <RefreshCw className="h-10 w-10 animate-spin mx-auto text-primary mb-4" />
                  <p className="text-muted-foreground">Loading entries...</p>
                </div>
              ) : filteredEntries.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Users className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                    <p className="text-muted-foreground">No portal entries found.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="bg-card rounded-xl border border-border overflow-hidden shadow-luxury">
                  <div className="grid grid-cols-5 bg-secondary/30 p-4 text-sm font-medium text-muted-foreground border-b border-border">
                    <div>Player</div>
                    <div>Position</div>
                    <div>From</div>
                    <div>To</div>
                    <div>Date</div>
                  </div>
                  {filteredEntries.map((entry, i) => (
                    <div 
                      key={entry.id} 
                      className="grid grid-cols-5 p-4 items-center border-b border-border last:border-0 hover:bg-secondary/10 transition-colors"
                      data-testid={`row-entry-${i}`}
                    >
                      <div className="font-medium" data-testid={`text-player-${i}`}>
                        {entry.playerName}
                      </div>
                      <div>
                        <Badge variant="secondary">{entry.position}</Badge>
                      </div>
                      <div className="text-muted-foreground">{entry.fromSchool}</div>
                      <div className="text-muted-foreground">
                        {entry.toSchool || <span className="text-gray-400">—</span>}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {entry.createdAt ? format(new Date(entry.createdAt), "MMM d") : "—"}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="by-position">
              {isLoading ? (
                <div className="text-center py-12">
                  <RefreshCw className="h-10 w-10 animate-spin mx-auto text-primary mb-4" />
                  <p className="text-muted-foreground">Loading position data...</p>
                </div>
              ) : positionTotals.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Users className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                    <p className="text-muted-foreground">No position data available.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
                  {positionTotals.map((pos, i) => (
                    <Card key={pos.position} className="hover:shadow-md transition-shadow" data-testid={`card-position-${i}`}>
                      <CardContent className="p-6 text-center">
                        <div className="text-3xl font-bold text-primary mb-2">{pos.count}</div>
                        <div className="text-lg font-semibold">{pos.position}</div>
                        <div className="text-sm text-muted-foreground">players entered</div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}

        <div className="text-center text-sm text-muted-foreground mt-8">
          <p>Data sourced from verified intel extractions. Updates automatically.</p>
        </div>
      </div>
      <ChatWidget />
    </Layout>
  );
}
