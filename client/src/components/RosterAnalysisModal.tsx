import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { 
  Users, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  Lock,
  Calendar,
  Trophy,
  BarChart3
} from "lucide-react";
import { differenceInDays } from "date-fns";

interface RosterAnalysis {
  found: boolean;
  teamId?: string;
  teamName?: string;
  conference?: string;
  totalPlayers: number;
  byPosition: Record<string, number>;
  byClass: Record<string, number>;
  transfersIn: number;
  transfersOut: number;
  needs: Array<{ position: string; current: number; ideal: number; need: number }>;
  message?: string;
}

interface RosterAnalysisModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolName: string;
  coachName: string;
  hasActiveSubscription: boolean;
}

export default function RosterAnalysisModal({ 
  open, 
  onOpenChange, 
  schoolName, 
  coachName,
  hasActiveSubscription 
}: RosterAnalysisModalProps) {
  const { data: rosterData, isLoading, error } = useQuery<RosterAnalysis>({
    queryKey: ["school-roster", schoolName],
    queryFn: async () => {
      const res = await fetch(`/api/school-roster/${encodeURIComponent(schoolName)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch roster");
      return res.json();
    },
    enabled: open && !!schoolName,
  });

  const portalWindowStart = new Date("2026-01-02");
  const today = new Date();
  const daysUntilPortal = differenceInDays(portalWindowStart, today);
  const portalOpen = daysUntilPortal <= 0;

  const topPositions = rosterData?.byPosition 
    ? Object.entries(rosterData.byPosition)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
    : [];

  const topNeeds = rosterData?.needs?.slice(0, 5) || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-12 w-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <Trophy className="h-6 w-6 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-xl">{schoolName}</DialogTitle>
              <p className="text-sm text-muted-foreground">{coachName}</p>
            </div>
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 text-center">
            <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-3" />
            <p className="text-muted-foreground">Loading roster analysis...</p>
          </div>
        ) : error || !rosterData?.found ? (
          <div className="py-8 text-center">
            <AlertTriangle className="h-8 w-8 mx-auto text-amber-500 mb-3" />
            <p className="text-muted-foreground">
              {rosterData?.message || "Could not load roster data for this school"}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {rosterData.conference && (
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                {rosterData.conference}
              </Badge>
            )}

            <div className="grid grid-cols-2 gap-4">
              <Card className="border-border">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Users className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold" data-testid="text-total-roster">
                      {rosterData.totalPlayers}
                    </p>
                    <p className="text-xs text-muted-foreground">Total Roster</p>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-10 w-10 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Calendar className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-primary">
                      {portalOpen ? "OPEN" : `${daysUntilPortal} days`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {portalOpen ? "Portal Window Active" : "Until Portal Opens"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {hasActiveSubscription ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-primary" />
                    <h3 className="font-semibold">Position Breakdown</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {topPositions.map(([pos, count]) => (
                      <div 
                        key={pos} 
                        className="flex items-center justify-between p-2 bg-secondary/30 rounded-lg"
                        data-testid={`position-${pos}`}
                      >
                        <span className="font-medium text-sm">{pos}</span>
                        <Badge variant="secondary">{count} players</Badge>
                      </div>
                    ))}
                  </div>
                </div>

                {topNeeds.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      <h3 className="font-semibold">Position Needs</h3>
                    </div>
                    <div className="space-y-2">
                      {topNeeds.map(({ position, current, ideal, need }) => (
                        <div key={position} className="space-y-1" data-testid={`need-${position}`}>
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">{position}</span>
                            <span className="text-amber-600 font-medium flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" />
                              Need: {need} more
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Progress value={(current / ideal) * 100} className="h-2 flex-1" />
                            <span className="text-xs text-muted-foreground w-16 text-right">
                              {current}/{ideal}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <Card className="border-emerald-200 bg-emerald-50/50">
                    <CardContent className="p-4 flex items-center gap-3">
                      <TrendingUp className="h-5 w-5 text-emerald-600" />
                      <div>
                        <p className="text-xl font-bold text-emerald-700">
                          {rosterData.transfersIn}
                        </p>
                        <p className="text-xs text-emerald-600">Transfers In</p>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="border-red-200 bg-red-50/50">
                    <CardContent className="p-4 flex items-center gap-3">
                      <TrendingDown className="h-5 w-5 text-red-600" />
                      <div>
                        <p className="text-xl font-bold text-red-700">
                          {rosterData.transfersOut}
                        </p>
                        <p className="text-xs text-red-600">Transfers Out</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            ) : (
              <div className="bg-secondary/30 rounded-xl p-6 text-center border border-border">
                <Lock className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                <h4 className="font-semibold mb-2">Premium Feature</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  Subscribe to see position breakdown, roster needs, and transfer activity.
                </p>
                <a 
                  href="/pricing" 
                  className="inline-flex items-center justify-center px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm hover:bg-primary/90 transition-colors"
                  data-testid="link-upgrade-roster"
                >
                  Upgrade to Premium
                </a>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
