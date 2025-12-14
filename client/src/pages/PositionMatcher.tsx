import { useState } from "react";
import Layout from "@/components/Layout";
import ChatWidget from "@/components/ChatWidget";
import Paywall from "@/components/Paywall";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Target, 
  Search, 
  AlertTriangle, 
  Mail, 
  Twitter, 
  Lock,
  Trophy,
  Users,
  Loader2,
  TrendingUp,
  Gauge
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";

const POSITIONS = [
  { value: "QB", label: "Quarterback (QB)" },
  { value: "RB", label: "Running Back (RB)" },
  { value: "WR", label: "Wide Receiver (WR)" },
  { value: "TE", label: "Tight End (TE)" },
  { value: "OL", label: "Offensive Line (OL)" },
  { value: "DL", label: "Defensive Line (DL)" },
  { value: "DE", label: "Defensive End (DE)" },
  { value: "DT", label: "Defensive Tackle (DT)" },
  { value: "LB", label: "Linebacker (LB)" },
  { value: "CB", label: "Cornerback (CB)" },
  { value: "S", label: "Safety (S)" },
  { value: "DB", label: "Defensive Back (DB)" },
  { value: "K", label: "Kicker (K)" },
  { value: "P", label: "Punter (P)" },
];

const CLASS_YEARS = [
  { value: "2025", label: "Class of 2025" },
  { value: "2026", label: "Class of 2026" },
  { value: "2027", label: "Class of 2027" },
  { value: "2028", label: "Class of 2028" },
];

interface PositionMatch {
  teamId: string;
  school: string;
  conference: string;
  currentCount: number;
  idealCount: number;
  need: number;
  coach: {
    id: string;
    name: string;
    position: string;
    email: string | null;
    twitter: string | null;
  } | null;
}

export default function PositionMatcher() {
  const [selectedPosition, setSelectedPosition] = useState<string>("");
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [searchTriggered, setSearchTriggered] = useState(false);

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

  const { data: matchData, isLoading, refetch } = useQuery<{ position: string; matches: PositionMatch[]; total: number }>({
    queryKey: ["position-matches", selectedPosition, userEmail],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (userEmail) params.append('email', userEmail);
      const res = await fetch(`/api/position-matches/${selectedPosition}?${params}`);
      if (!res.ok) throw new Error("Failed to fetch matches");
      return res.json();
    },
    enabled: searchTriggered && !!selectedPosition,
  });

  // Success Probability Score query
  const { data: successData, isLoading: successLoading } = useQuery<{
    probability: number;
    schoolsWithNeed: number;
    message: string;
    factors: { positionDemand: number; levelTransitionRate: number; marketNeed: number };
  }>({
    queryKey: ["success-probability", selectedPosition],
    queryFn: async () => {
      const res = await fetch(`/api/success-probability?position=${selectedPosition}&currentLevel=FBS`);
      if (!res.ok) throw new Error("Failed to fetch probability");
      return res.json();
    },
    enabled: searchTriggered && !!selectedPosition,
  });

  const handleSearch = () => {
    if (selectedPosition) {
      setSearchTriggered(true);
      refetch();
    }
  };

  return (
    <Layout>
      <Paywall>
        <div className="space-y-8 max-w-4xl mx-auto">
          <div className="text-center space-y-4 mb-8">
            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 px-4 py-1">
              AI-Powered Matching
            </Badge>
            <h1 className="text-5xl font-heading font-bold">Find Your Fit</h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Discover schools with roster needs at your position. Get matched with programs actively looking for talent like you.
            </p>
          </div>

          <Card className="border-primary/20 shadow-luxury">
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="h-12 w-12 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Target className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">Your Player Profile</h2>
                  <p className="text-sm text-muted-foreground">Tell us about yourself</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Position</label>
                  <Select value={selectedPosition} onValueChange={setSelectedPosition}>
                    <SelectTrigger data-testid="select-position">
                      <SelectValue placeholder="Select your position" />
                    </SelectTrigger>
                    <SelectContent>
                      {POSITIONS.map((pos) => (
                        <SelectItem key={pos.value} value={pos.value}>
                          {pos.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Class Year</label>
                  <Select value={selectedClass} onValueChange={setSelectedClass}>
                    <SelectTrigger data-testid="select-class">
                      <SelectValue placeholder="Select your class" />
                    </SelectTrigger>
                    <SelectContent>
                      {CLASS_YEARS.map((year) => (
                        <SelectItem key={year.value} value={year.value}>
                          {year.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button 
                    className="w-full h-10 bg-primary text-primary-foreground hover:bg-primary/90"
                    onClick={handleSearch}
                    disabled={!selectedPosition || isLoading}
                    data-testid="button-find-matches"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Analyzing Rosters...
                      </>
                    ) : (
                      <>
                        <Search className="mr-2 h-4 w-4" />
                        Find Schools
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {isLoading && (
            <div className="text-center py-12">
              <Loader2 className="h-10 w-10 animate-spin mx-auto text-primary mb-4" />
              <p className="text-lg font-medium">Analyzing FBS Rosters...</p>
              <p className="text-sm text-muted-foreground">Finding schools that need {selectedPosition}s</p>
            </div>
          )}

          {successData && !successLoading && (
            <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-transparent shadow-luxury">
              <CardContent className="p-6">
                <div className="flex items-start gap-6">
                  <div className="h-16 w-16 bg-emerald-100 rounded-xl flex items-center justify-center shrink-0">
                    <Gauge className="h-8 w-8 text-emerald-600" />
                  </div>
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-lg">Portal Success Probability</h3>
                      <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-lg px-3">
                        {successData.probability}%
                      </Badge>
                    </div>
                    <Progress value={successData.probability} className="h-3" />
                    <p className="text-sm text-muted-foreground" data-testid="text-success-message">
                      {successData.message}
                    </p>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <TrendingUp className="h-3 w-3" /> Position Demand: {successData.factors.positionDemand}%
                      </span>
                      <span>Level Transition: {successData.factors.levelTransitionRate}%</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {matchData && !isLoading && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-heading font-bold">
                  Schools Needing {matchData.position}s
                </h2>
                <Badge variant="secondary" className="text-sm">
                  {matchData.matches.length} matches found
                </Badge>
              </div>

              {matchData.matches.length === 0 ? (
                <Card className="border-border">
                  <CardContent className="p-8 text-center">
                    <Users className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                    <p className="text-muted-foreground">
                      No schools with significant needs at {matchData.position} found.
                    </p>
                    <p className="text-sm text-muted-foreground mt-2">
                      Try a different position or check back later.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4">
                  {matchData.matches.map((match, i) => (
                    <Card 
                      key={match.teamId} 
                      className="border-border hover:border-primary/30 transition-all"
                      data-testid={`card-match-${i}`}
                    >
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className="h-12 w-12 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
                              <Trophy className="h-6 w-6 text-primary" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-bold text-lg">{match.school}</h3>
                                <Badge variant="outline" className="text-xs">
                                  {match.conference}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge 
                                  variant="secondary" 
                                  className="bg-amber-100 text-amber-700 border-amber-200"
                                >
                                  <AlertTriangle className="h-3 w-3 mr-1" />
                                  Need: {match.need} {matchData.position}s
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  Current: {match.currentCount}/{match.idealCount}
                                </span>
                              </div>
                            </div>
                          </div>

                          {match.coach && (
                            <div className="text-right shrink-0">
                              {hasActiveSubscription ? (
                                <div className="space-y-2">
                                  <p className="text-sm font-medium">{match.coach.name}</p>
                                  <p className="text-xs text-muted-foreground">{match.coach.position}</p>
                                  <div className="flex items-center gap-2 justify-end">
                                    {match.coach.email && (
                                      <a 
                                        href={`mailto:${match.coach.email}`}
                                        className="p-2 bg-secondary hover:bg-secondary/80 rounded-lg transition-colors"
                                        data-testid={`link-email-${i}`}
                                      >
                                        <Mail className="h-4 w-4 text-muted-foreground" />
                                      </a>
                                    )}
                                    {match.coach.twitter && (
                                      <a 
                                        href={`https://twitter.com/${match.coach.twitter.replace('@', '')}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-2 bg-secondary hover:bg-secondary/80 rounded-lg transition-colors"
                                        data-testid={`link-twitter-${i}`}
                                      >
                                        <Twitter className="h-4 w-4 text-blue-500" />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-center">
                                  <Lock className="h-5 w-5 text-muted-foreground mx-auto mb-1" />
                                  <p className="text-xs text-muted-foreground">Contact info</p>
                                  <a 
                                    href="/pricing" 
                                    className="text-xs text-primary hover:underline"
                                    data-testid={`link-unlock-${i}`}
                                  >
                                    Unlock
                                  </a>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Paywall>
      <ChatWidget />
    </Layout>
  );
}
