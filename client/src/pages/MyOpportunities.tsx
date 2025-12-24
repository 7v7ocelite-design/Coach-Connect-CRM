import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Target,
  Sparkles,
  Loader2,
  RefreshCw,
  School,
  Trophy,
  GraduationCap,
  MapPin,
  Zap,
  Eye,
  Mail,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Star,
  TrendingUp,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";

type OpportunityMatch = {
  id: string;
  schoolName: string;
  division: string | null;
  conference: string | null;
  position: string;
  fitScore: number;
  positionNeedScore: number;
  levelFitScore: number;
  academicFitScore: number;
  geographicFitScore: number;
  athleticFitScore: number;
  matchReasons: string[] | null;
  spotsAvailable: number | null;
  scholarshipAvailable: boolean | null;
  status: string;
  viewedAt: string | null;
  contactedAt: string | null;
  createdAt: string | null;
};

function getFitScoreColor(score: number) {
  if (score >= 80) return "text-green-600 bg-green-100";
  if (score >= 60) return "text-yellow-600 bg-yellow-100";
  if (score >= 40) return "text-orange-600 bg-orange-100";
  return "text-red-600 bg-red-100";
}

function getFitScoreLabel(score: number) {
  if (score >= 80) return "Excellent Fit";
  if (score >= 60) return "Good Fit";
  if (score >= 40) return "Moderate Fit";
  return "Low Fit";
}

function getDivisionBadgeColor(division: string | null) {
  if (!division) return "bg-gray-500 text-white";
  const d = division.toUpperCase();
  if (d.includes("FBS")) return "bg-amber-500 text-white";
  if (d.includes("FCS")) return "bg-blue-500 text-white";
  if (d.includes("D2")) return "bg-green-500 text-white";
  if (d.includes("D3")) return "bg-purple-500 text-white";
  return "bg-gray-500 text-white";
}

function MatchCard({
  match,
  onUpdateStatus,
  isUpdating,
  rank,
}: {
  match: OpportunityMatch;
  onUpdateStatus: (id: string, status: string) => void;
  isUpdating: boolean;
  rank: number;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      layout
    >
      <Card
        className={`border-2 transition-all hover:shadow-lg cursor-pointer ${
          match.status === "dismissed"
            ? "opacity-50 border-gray-200"
            : match.fitScore >= 80
            ? "border-[#D4A843]/50 hover:border-[#D4A843]"
            : "border-gray-200 hover:border-gray-300"
        }`}
        onClick={() => setExpanded(!expanded)}
        data-testid={`match-card-${match.id}`}
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4 flex-1 min-w-0">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-[#D4A843] text-white flex items-center justify-center font-bold text-lg">
                {rank}
              </div>
              <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                <h3 className="font-bold text-lg text-gray-900 truncate">
                  {match.schoolName}
                </h3>
                {match.division && (
                  <Badge className={getDivisionBadgeColor(match.division)}>
                    {match.division}
                  </Badge>
                )}
                {match.scholarshipAvailable && (
                  <Badge className="bg-green-600 text-white">
                    <Star className="h-3 w-3 mr-1" />
                    Scholarship
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
                <span className="font-medium">{match.position}</span>
                {match.conference && (
                  <>
                    <span>•</span>
                    <span>{match.conference}</span>
                  </>
                )}
                {match.spotsAvailable && match.spotsAvailable > 0 && (
                  <>
                    <span>•</span>
                    <span className="text-green-600 font-medium">
                      {match.spotsAvailable} spot{match.spotsAvailable > 1 ? "s" : ""} available
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-1 mb-3">
                {match.matchReasons?.slice(0, 3).map((reason, i) => (
                  <Badge
                    key={i}
                    variant="outline"
                    className="text-xs bg-gray-50"
                  >
                    {reason}
                  </Badge>
                ))}
                {match.matchReasons && match.matchReasons.length > 3 && (
                  <Badge variant="outline" className="text-xs">
                    +{match.matchReasons.length - 3} more
                  </Badge>
                )}
              </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center ${getFitScoreColor(
                  match.fitScore
                )}`}
              >
                <div className="text-center">
                  <div className="text-xl font-bold">{match.fitScore}</div>
                  <div className="text-[8px] uppercase">Fit</div>
                </div>
              </div>
              <span className="text-xs text-gray-500">
                {getFitScoreLabel(match.fitScore)}
              </span>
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
                <div className="pt-4 border-t border-gray-100 mt-4">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3">
                    Fit Score Breakdown
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
                    <div className="text-center">
                      <div className="text-xs text-gray-500 mb-1">Position</div>
                      <Progress value={match.positionNeedScore} className="h-2" />
                      <div className="text-xs font-medium mt-1">
                        {match.positionNeedScore}%
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-500 mb-1">Level</div>
                      <Progress value={match.levelFitScore} className="h-2" />
                      <div className="text-xs font-medium mt-1">
                        {match.levelFitScore}%
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-500 mb-1">Academic</div>
                      <Progress value={match.academicFitScore} className="h-2" />
                      <div className="text-xs font-medium mt-1">
                        {match.academicFitScore}%
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-500 mb-1">Location</div>
                      <Progress value={match.geographicFitScore} className="h-2" />
                      <div className="text-xs font-medium mt-1">
                        {match.geographicFitScore}%
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-500 mb-1">Athletic</div>
                      <Progress value={match.athleticFitScore} className="h-2" />
                      <div className="text-xs font-medium mt-1">
                        {match.athleticFitScore}%
                      </div>
                    </div>
                  </div>

                  {match.matchReasons && match.matchReasons.length > 0 && (
                    <div className="mb-4">
                      <h4 className="text-sm font-semibold text-gray-700 mb-2">
                        Why This Match
                      </h4>
                      <ul className="text-sm text-gray-600 space-y-1">
                        {match.matchReasons.map((reason, i) => (
                          <li key={i} className="flex items-center gap-2">
                            <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                            {reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {match.status !== "viewed" && match.status !== "contacted" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateStatus(match.id, "viewed");
                        }}
                        disabled={isUpdating}
                        data-testid={`btn-mark-viewed-${match.id}`}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        Mark Viewed
                      </Button>
                    )}
                    {match.status !== "contacted" && (
                      <Button
                        size="sm"
                        className="bg-[#D4A843] hover:bg-[#b58d33] text-white"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateStatus(match.id, "contacted");
                        }}
                        disabled={isUpdating}
                        data-testid={`btn-contact-${match.id}`}
                      >
                        <Mail className="h-4 w-4 mr-1" />
                        I Contacted Them
                      </Button>
                    )}
                    {match.status !== "dismissed" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-gray-500"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateStatus(match.id, "dismissed");
                        }}
                        disabled={isUpdating}
                        data-testid={`btn-dismiss-${match.id}`}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Not Interested
                      </Button>
                    )}
                    <Link href="/database">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <School className="h-4 w-4 mr-1" />
                        Find Coaches
                      </Button>
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex justify-center mt-2">
            {expanded ? (
              <ChevronUp className="h-4 w-4 text-gray-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-gray-400" />
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function MyOpportunities() {
  const [activeTab, setActiveTab] = useState("all");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: meData, isLoading: meLoading } = useQuery({
    queryKey: ["/api/me"],
    queryFn: async () => {
      const res = await fetch("/api/me", { credentials: "include" });
      return res.json();
    },
  });

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["/api/profile"],
    queryFn: async () => {
      const res = await fetch("/api/profile", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!meData?.user,
  });

  const {
    data: matches = [],
    isLoading: matchesLoading,
    refetch: refetchMatches,
  } = useQuery<OpportunityMatch[]>({
    queryKey: ["/api/my-matches"],
    queryFn: async () => {
      const res = await fetch("/api/my-matches", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!meData?.user,
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/my-matches/generate", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to generate matches");
      }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/my-matches"] });
      toast({
        title: "Matches Generated!",
        description: `Found ${data.matchesGenerated} schools that match your profile.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await fetch(`/api/my-matches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update match");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/my-matches"] });
    },
  });

  const isLoading = meLoading || profileLoading || matchesLoading;
  const isLoggedIn = !!meData?.user;

  const filteredMatches = matches.filter((m) => {
    if (activeTab === "all") return m.status !== "dismissed";
    if (activeTab === "new") return m.status === "new";
    if (activeTab === "viewed") return m.status === "viewed";
    if (activeTab === "contacted") return m.status === "contacted";
    if (activeTab === "dismissed") return m.status === "dismissed";
    return true;
  });

  const stats = {
    total: matches.length,
    new: matches.filter((m) => m.status === "new").length,
    viewed: matches.filter((m) => m.status === "viewed").length,
    contacted: matches.filter((m) => m.status === "contacted").length,
    excellent: matches.filter((m) => m.fitScore >= 80).length,
  };

  if (!isLoggedIn && !meLoading) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center">
          <Card className="max-w-md w-full">
            <CardContent className="pt-6 text-center">
              <AlertCircle className="h-12 w-12 text-[#D4A843] mx-auto mb-4" />
              <h2 className="text-xl font-bold mb-2">Sign In Required</h2>
              <p className="text-gray-600 mb-4">
                Create an account to see which schools need your position right now.
              </p>
              <div className="flex gap-2 justify-center">
                <Link href="/login">
                  <Button variant="outline">Sign In</Button>
                </Link>
                <Link href="/register">
                  <Button className="bg-[#D4A843] hover:bg-[#b58d33] text-white">
                    Create Account
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <h1 className="text-4xl font-heading font-bold text-gray-900 mb-2">
            <Target className="inline h-10 w-10 text-[#D4A843] mr-2" />
            My Opportunity Matches
          </h1>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Schools that need YOUR position, ranked by how well you fit their program
          </p>
        </motion.div>

        {!profile?.position && !profileLoading && (
          <Card className="border-[#D4A843] bg-[#D4A843]/5">
            <CardContent className="py-4">
              <div className="flex items-center gap-4">
                <AlertCircle className="h-8 w-8 text-[#D4A843]" />
                <div className="flex-1">
                  <h3 className="font-semibold">Complete Your Profile</h3>
                  <p className="text-sm text-gray-600">
                    Set your position, division, and preferences to get personalized matches.
                  </p>
                </div>
                <Link href="/profile">
                  <Button className="bg-[#D4A843] hover:bg-[#b58d33] text-white">
                    Complete Profile
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="p-4 rounded-xl border bg-amber-50 text-amber-600 border-amber-200" data-testid="stat-total">
            <div className="flex items-center gap-2 mb-2">
              <Target className="h-5 w-5" />
              <span className="text-sm font-medium">Total Matches</span>
            </div>
            <div className="text-2xl font-bold">{stats.total}</div>
          </div>
          <div className="p-4 rounded-xl border bg-green-50 text-green-600 border-green-200" data-testid="stat-excellent">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="h-5 w-5" />
              <span className="text-sm font-medium">High Fit (80+)</span>
            </div>
            <div className="text-2xl font-bold">{stats.excellent}</div>
          </div>
          <div className="p-4 rounded-xl border bg-red-50 text-red-600 border-red-200" data-testid="stat-critical">
            <div className="flex items-center gap-2 mb-2">
              <Trophy className="h-5 w-5" />
              <span className="text-sm font-medium">Critical Need</span>
            </div>
            <div className="text-2xl font-bold">{matches.filter(m => m.positionNeedScore >= 90).length}</div>
          </div>
          <div className="p-4 rounded-xl border bg-blue-50 text-blue-600 border-blue-200" data-testid="stat-new">
            <div className="flex items-center gap-2 mb-2">
              <Star className="h-5 w-5" />
              <span className="text-sm font-medium">New</span>
            </div>
            <div className="text-2xl font-bold">{stats.new}</div>
          </div>
          <div className="p-4 rounded-xl border bg-purple-50 text-purple-600 border-purple-200" data-testid="stat-contacted">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="h-5 w-5" />
              <span className="text-sm font-medium">Contacted</span>
            </div>
            <div className="text-2xl font-bold">{stats.contacted}</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full sm:w-auto">
            <TabsList>
              <TabsTrigger value="all">All ({matches.length - matches.filter(m => m.status === 'dismissed').length})</TabsTrigger>
              <TabsTrigger value="new">New ({stats.new})</TabsTrigger>
              <TabsTrigger value="viewed">Viewed ({stats.viewed})</TabsTrigger>
              <TabsTrigger value="contacted">Contacted ({stats.contacted})</TabsTrigger>
              <TabsTrigger value="dismissed">Dismissed</TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending || !profile?.position}
            className="bg-[#D4A843] hover:bg-[#b58d33] text-white"
            data-testid="btn-generate-matches"
          >
            {generateMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 mr-2" />
            )}
            {matches.length > 0 ? "Refresh Matches" : "Find My Matches"}
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#D4A843]" />
          </div>
        ) : filteredMatches.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Target className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                {matches.length === 0
                  ? "No Matches Yet"
                  : "No matches in this category"}
              </h3>
              <p className="text-gray-500 mb-4">
                {matches.length === 0
                  ? "Click 'Find My Matches' to discover schools that need your position."
                  : "Try a different filter to see more opportunities."}
              </p>
              {matches.length === 0 && profile?.position && (
                <Button
                  onClick={() => generateMutation.mutate()}
                  disabled={generateMutation.isPending}
                  className="bg-[#D4A843] hover:bg-[#b58d33] text-white"
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  Find My Matches
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <AnimatePresence>
              {filteredMatches.map((match, index) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  rank={index + 1}
                  onUpdateStatus={(id, status) =>
                    updateStatusMutation.mutate({ id, status })
                  }
                  isUpdating={updateStatusMutation.isPending}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </Layout>
  );
}
