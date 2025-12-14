import Layout from "@/components/Layout";
import ChatWidget from "@/components/ChatWidget";
import Paywall from "@/components/Paywall";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  RefreshCw, 
  Lock,
  ArrowRightLeft,
  Calendar
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

interface PortalEntry {
  playerName: string | null;
  position: string;
  previousSchool: string | null;
  date: string;
  headline: string;
  isBlurred: boolean;
}

export default function PortalTracker() {
  const userEmail = localStorage.getItem("cfb_user_email");
  
  const { data: subscriptionData } = useQuery({
    queryKey: ["subscription", userEmail],
    queryFn: async () => {
      if (!userEmail) return { hasActiveSubscription: false };
      const res = await fetch(`/api/subscription/check/${encodeURIComponent(userEmail)}`);
      return res.json();
    },
    enabled: !!userEmail,
  });
  const hasActiveSubscription = subscriptionData?.hasActiveSubscription || false;

  const { data: entriesData, isLoading, refetch, dataUpdatedAt } = useQuery<{ entries: PortalEntry[]; total: number }>({
    queryKey: ["portal-entries", userEmail],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (userEmail) params.append('email', userEmail);
      const res = await fetch(`/api/portal-entries?${params}`);
      if (!res.ok) throw new Error("Failed to fetch entries");
      return res.json();
    },
    refetchInterval: 1000 * 60 * 30, // Refresh every 30 minutes
  });

  const entries = entriesData?.entries || [];

  return (
    <Layout>
      <Paywall>
        <div className="space-y-8 max-w-5xl mx-auto">
          <div className="text-center space-y-4 mb-8">
            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 px-4 py-1">
              Live Updates
            </Badge>
            <h1 className="text-5xl font-heading font-bold">Portal Tracker</h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Real-time tracking of players entering the transfer portal. Stay ahead of the competition.
            </p>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <ArrowRightLeft className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="font-bold">Who's Entering the Portal</h2>
                <p className="text-sm text-muted-foreground">
                  {dataUpdatedAt ? `Last updated: ${format(new Date(dataUpdatedAt), "MMM d, h:mm a")}` : "Updates every 30 minutes"}
                </p>
              </div>
            </div>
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

          {isLoading ? (
            <div className="text-center py-12">
              <RefreshCw className="h-10 w-10 animate-spin mx-auto text-primary mb-4" />
              <p className="text-muted-foreground">Loading portal entries...</p>
            </div>
          ) : entries.length === 0 ? (
            <Card className="border-border">
              <CardContent className="p-8 text-center">
                <Users className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                <p className="text-muted-foreground">No portal entries found at this time.</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Check back during portal window periods for live updates.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="bg-card rounded-xl border border-border overflow-hidden shadow-luxury">
              <div className="grid grid-cols-4 bg-secondary/30 p-4 text-sm font-medium text-muted-foreground border-b border-border">
                <div>Player</div>
                <div>Position</div>
                <div>Previous School</div>
                <div>Date</div>
              </div>
              {entries.map((entry, i) => (
                <div 
                  key={i} 
                  className="grid grid-cols-4 p-4 items-center border-b border-border last:border-0 hover:bg-secondary/10 transition-colors"
                  data-testid={`row-entry-${i}`}
                >
                  <div className="font-medium">
                    {entry.isBlurred ? (
                      <div className="flex items-center gap-2">
                        <span className="blur-sm select-none">Player Name</span>
                        <Lock className="h-3 w-3 text-muted-foreground" />
                      </div>
                    ) : (
                      <span data-testid={`text-player-${i}`}>{entry.playerName}</span>
                    )}
                  </div>
                  <div>
                    <Badge variant="secondary">{entry.position}</Badge>
                  </div>
                  <div>
                    {entry.isBlurred ? (
                      <div className="flex items-center gap-2">
                        <span className="blur-sm select-none">School Name</span>
                        <Lock className="h-3 w-3 text-muted-foreground" />
                      </div>
                    ) : (
                      <span className="text-muted-foreground">{entry.previousSchool}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {entry.date}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!hasActiveSubscription && entries.length > 0 && (
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="p-6 text-center">
                <Lock className="h-8 w-8 mx-auto text-primary mb-3" />
                <h3 className="font-bold mb-2">Unlock Full Portal Intel</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Subscribe to see player names, schools, and complete transfer details.
                </p>
                <a 
                  href="/pricing" 
                  className="inline-flex items-center justify-center px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
                  data-testid="link-unlock-tracker"
                >
                  Upgrade to Premium
                </a>
              </CardContent>
            </Card>
          )}
        </div>
      </Paywall>
      <ChatWidget />
    </Layout>
  );
}
