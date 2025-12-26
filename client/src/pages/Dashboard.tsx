import { useState, useEffect } from "react";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Users, 
  Star, 
  Mail, 
  Phone, 
  Calendar,
  Target,
  RefreshCw,
  TrendingDown,
  Flame,
  School,
  ExternalLink,
  Crown,
  User,
  Loader2,
  Settings,
  Trophy,
  Zap,
  Eye,
  Heart,
  Search,
  Filter,
  ChevronRight,
  Gamepad2,
  X
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { motion } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ChatWidget from "@/components/ChatWidget";
import FeaturedGMs from "@/components/FeaturedGMs";
import ResearchInsightsPanel from "@/components/ResearchInsightsPanel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { formatDistanceToNow } from "date-fns";
import {
  HudStatCard,
  FilterChips,
  CoachCard,
  PositionBadge,
  DivisionBadge,
} from "@/components/ncaa";

const POSITIONS = [
  { value: "QB", label: "Quarterback (QB)" },
  { value: "RB", label: "Running Back (RB)" },
  { value: "WR", label: "Wide Receiver (WR)" },
  { value: "TE", label: "Tight End (TE)" },
  { value: "OL", label: "Offensive Line (OL)" },
  { value: "DL", label: "Defensive Line (DL)" },
  { value: "LB", label: "Linebacker (LB)" },
  { value: "DB", label: "Defensive Back (DB)" },
  { value: "K", label: "Kicker (K)" },
  { value: "P", label: "Punter (P)" },
];

const ELIGIBILITY = [
  { value: "freshman", label: "Freshman" },
  { value: "sophomore", label: "Sophomore" },
  { value: "junior", label: "Junior" },
  { value: "senior", label: "Senior" },
  { value: "grad", label: "Graduate Transfer" },
];

const DIVISIONS = ["FBS", "FCS", "D2", "D3"];

const TABS = [
  { id: "recruiting", label: "Recruiting Board" },
  { id: "coaches", label: "Coach Database" },
  { id: "schools", label: "Schools" },
];

interface UserProfile {
  id: string;
  userId: string;
  position: string | null;
  currentSchool: string | null;
  eligibility: string | null;
  preferredDivisions: string | null;
  preferredConferences: string | null;
}

interface DashboardData {
  stats: {
    totalCoaches: number;
    totalSchools: number;
    coachingChangesCount: number;
    positionOpportunitiesCount: number;
    daysUntilPortal: number;
  };
  coachingChanges: any[];
  portalEntries: any[];
  hotOpportunities: any[];
  conferenceStats: { conference: string; count: number }[];
}

interface WatchlistItem {
  id: string;
  schoolId: string;
  notes: string | null;
  school: {
    id: string;
    name: string;
    conference: string | null;
    division: string | null;
    state: string | null;
  } | null;
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const { user, hasActiveSubscription, loading: authLoading } = useAuth();
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileDismissed, setProfileDismissed] = useState(false);
  const [activeTab, setActiveTab] = useState("recruiting");
  const [starFilter, setStarFilter] = useState("All");
  
  const [position, setPosition] = useState("");
  const [currentSchool, setCurrentSchool] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [selectedDivisions, setSelectedDivisions] = useState<string[]>(["FBS"]);

  const { data: profileData, isLoading: profileLoading } = useQuery({
    queryKey: ['/api/user-profile'],
    queryFn: async () => {
      const res = await fetch('/api/user-profile', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch profile');
      return res.json();
    },
    enabled: !!user,
  });

  const userProfile = profileData?.profile as UserProfile | null;
  const userPosition = userProfile?.position || position || 'QB';

  const { data: dashboardData, isLoading: dashboardLoading, refetch: refetchDashboard } = useQuery<DashboardData>({
    queryKey: ['/api/dashboard', userPosition],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard?position=${userPosition}`);
      if (!res.ok) throw new Error('Failed to fetch dashboard');
      return res.json();
    },
  });

  const { data: watchlistData } = useQuery({
    queryKey: ['/api/watchlist'],
    queryFn: async () => {
      const res = await fetch('/api/watchlist', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch watchlist');
      return res.json();
    },
    enabled: !!user,
  });

  const { data: featuredCoaches } = useQuery({
    queryKey: ['/api/coaches/featured'],
    queryFn: async () => {
      const res = await fetch('/api/coaches?limit=6&hasEmail=true');
      if (!res.ok) return { coaches: [] };
      return res.json();
    },
  });

  const watchlist = (watchlistData?.watchlist || []) as WatchlistItem[];

  const saveProfileMutation = useMutation({
    mutationFn: async (data: any) => {
      console.log('[Profile] Saving profile data:', data);
      const res = await fetch('/api/user-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      console.log('[Profile] Response status:', res.status);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        console.error('[Profile] Save failed:', errorData);
        throw new Error(errorData.error || 'Failed to save profile');
      }
      return res.json();
    },
    onSuccess: (data) => {
      console.log('[Profile] Save successful:', data);
      queryClient.invalidateQueries({ queryKey: ['/api/user-profile'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard'] });
      setShowProfileModal(false);
    },
    onError: (error: Error) => {
      console.error('[Profile] Mutation error:', error.message);
      alert(`Failed to save profile: ${error.message}. Please try logging in first.`);
    },
  });

  // Admin users never see the profile prompt
  const isAdminUser = user?.email === 'info@ocelitefootball.com' || (user as any)?.isAdmin;
  const hasProfile = !!userProfile?.position;
  
  // Show profile banner only if: logged in, no profile, not admin, not dismissed
  const showProfileBanner = !hasProfile && !profileLoading && !isAdminUser && !profileDismissed;

  useEffect(() => {
    if (userProfile) {
      setPosition(userProfile.position || "");
      setCurrentSchool(userProfile.currentSchool || "");
      setEligibility(userProfile.eligibility || "");
      try {
        const divs = userProfile.preferredDivisions ? JSON.parse(userProfile.preferredDivisions) : ["FBS"];
        setSelectedDivisions(divs);
      } catch {
        setSelectedDivisions(["FBS"]);
      }
    }
  }, [userProfile]);

  const handleSaveProfile = () => {
    saveProfileMutation.mutate({
      position,
      currentSchool,
      eligibility,
      preferredDivisions: selectedDivisions,
    });
  };

  const toggleDivision = (div: string) => {
    setSelectedDivisions(prev => 
      prev.includes(div) ? prev.filter(d => d !== div) : [...prev, div]
    );
  };


  if (authLoading || dashboardLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center">
            <Gamepad2 className="h-12 w-12 animate-pulse text-primary mx-auto mb-4" />
            <p className="text-muted-foreground">Loading Command Center...</p>
          </div>
        </div>
      </Layout>
    );
  }

  // Redirect to login if not authenticated
  if (!user) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center max-w-md">
            <Gamepad2 className="h-16 w-16 text-primary mx-auto mb-6" />
            <h1 className="text-3xl font-heading font-bold text-foreground mb-4">
              Welcome to CFB Pipeline
            </h1>
            <p className="text-muted-foreground mb-6">
              Sign in to access your personalized recruiting dashboard, match with schools, and track opportunities.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/login">
                <Button className="bg-primary text-primary-foreground hover:bg-primary/90 w-full sm:w-auto">
                  Sign In
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="outline" className="w-full sm:w-auto">
                  Create Account
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <Dialog open={showProfileModal} onOpenChange={(open) => setShowProfileModal(open)}>
        <DialogContent 
          className="max-w-md bg-card border-border"
          onPointerDownOutside={(e) => {
            e.preventDefault();
            setShowProfileModal(false);
          }}
          onEscapeKeyDown={() => setShowProfileModal(false)}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-heading">
              <Gamepad2 className="h-5 w-5 text-primary" />
              Set Up Your Profile
            </DialogTitle>
            <DialogDescription>
              Tell us about yourself so we can show you relevant opportunities
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 pt-2">
            <div>
              <Label>Your Position</Label>
              <Select value={position} onValueChange={setPosition}>
                <SelectTrigger data-testid="select-position" className="bg-secondary border-border">
                  <SelectValue placeholder="Select your position" />
                </SelectTrigger>
                <SelectContent>
                  {POSITIONS.map(pos => (
                    <SelectItem key={pos.value} value={pos.value}>{pos.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label>Current School (Optional)</Label>
              <Input 
                value={currentSchool} 
                onChange={(e) => setCurrentSchool(e.target.value)}
                placeholder="e.g., Ohio State"
                data-testid="input-current-school"
                className="bg-secondary border-border"
              />
            </div>
            
            <div>
              <Label>Eligibility</Label>
              <Select value={eligibility} onValueChange={setEligibility}>
                <SelectTrigger data-testid="select-eligibility" className="bg-secondary border-border">
                  <SelectValue placeholder="Select your eligibility" />
                </SelectTrigger>
                <SelectContent>
                  {ELIGIBILITY.map(e => (
                    <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label>Preferred Division(s)</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {DIVISIONS.map(div => (
                  <button
                    key={div}
                    onClick={() => toggleDivision(div)}
                    className={`filter-chip ${selectedDivisions.includes(div) ? 'active' : ''}`}
                    data-testid={`badge-division-${div}`}
                  >
                    {div}
                  </button>
                ))}
              </div>
            </div>
            
            <Button 
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSaveProfile();
              }} 
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={!position || saveProfileMutation.isPending}
              data-testid="button-save-profile"
            >
              {saveProfileMutation.isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
              ) : (
                <>
                  <Zap className="mr-2 h-4 w-4" />
                  Start Recruiting
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="space-y-6"
      >
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center glow-green">
              <Trophy className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-3xl md:text-4xl font-heading font-bold tracking-wider text-foreground">
                CFB PIPELINE
              </h1>
              <p className="text-sm text-muted-foreground">Recruiting Command Center</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary/50 border border-border">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Season</span>
              <span className="text-xl font-heading font-bold text-foreground" data-testid="season">
                2025
              </span>
            </div>

            <div className="flex items-center gap-3">
              <PositionBadge position={userPosition} />
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-foreground">{user?.email?.split('@')[0] || "Player"}</p>
                <p className="text-xs text-muted-foreground">{currentSchool || userProfile?.currentSchool || "Free Agent"}</p>
              </div>
              
              {hasActiveSubscription ? (
                <Badge className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black border-0 font-bold">
                  <Crown className="h-3 w-3 mr-1" /> PLUS
                </Badge>
              ) : (
                <Link href="/pricing">
                  <Button size="sm" className="bg-yellow-500 hover:bg-yellow-600 text-black font-bold" data-testid="button-upgrade-plus">
                    <Crown className="h-3 w-3 mr-1" /> PLUS
                  </Button>
                </Link>
              )}

              <Button 
                variant="outline" 
                size="icon" 
                onClick={() => setShowProfileModal(true)}
                className="border-border hover:border-primary/50"
                data-testid="button-edit-profile"
              >
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </header>

        <div className="flex flex-wrap gap-2 border-b border-border pb-4">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                if (tab.id === "coaches") navigate("/coaches");
                else if (tab.id === "schools") navigate("/schools");
                else setActiveTab(tab.id);
              }}
              className={`filter-chip ${activeTab === tab.id && tab.id === "recruiting" ? 'active' : ''}`}
              data-testid={`tab-${tab.id}`}
            >
              {tab.id === "recruiting" && <Gamepad2 className="h-4 w-4 mr-2" />}
              {tab.id === "coaches" && <Users className="h-4 w-4 mr-2" />}
              {tab.id === "schools" && <School className="h-4 w-4 mr-2" />}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Profile Banner - Subtle prompt to build profile */}
        {showProfileBanner && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20 rounded-xl p-4 flex items-center gap-4"
          >
            <div className="h-10 w-10 bg-primary/20 text-primary rounded-full flex items-center justify-center shrink-0">
              <Target className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">
                Want personalized match recommendations?
              </p>
              <p className="text-xs text-muted-foreground">
                Complete your profile to see schools looking for your position
              </p>
            </div>
            <Button 
              size="sm" 
              onClick={() => setShowProfileModal(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
              data-testid="button-build-profile-banner"
            >
              <Gamepad2 className="h-4 w-4 mr-2" />
              Build Profile
            </Button>
            <button 
              onClick={() => setProfileDismissed(true)}
              className="absolute top-2 right-2 text-muted-foreground hover:text-foreground p-1"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <HudStatCard
            icon={Star}
            value={dashboardData?.hotOpportunities?.length || 0}
            label="Top Opportunities"
            sublabel={`${userPosition} Positions`}
            color="gold"
          />
          <HudStatCard
            icon={Zap}
            value={dashboardData?.stats.positionOpportunitiesCount || 0}
            label="Active Interests"
            sublabel="High Interest Coaches"
            color="green"
          />
          <HudStatCard
            icon={Target}
            value={watchlist.length}
            label="Total Prospects"
            sublabel="In Your Pipeline"
            color="purple"
          />
          <HudStatCard
            icon={Calendar}
            value={dashboardData?.stats.daysUntilPortal || 0}
            label="Days to Portal"
            sublabel="Jan 2 - Jan 16, 2026"
            color="blue"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-secondary/30 border border-border">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">Filters:</span>
          </div>
          <FilterChips
            chips={[
              { id: "All", label: "All" },
              { id: "5", label: "5★" },
              { id: "4", label: "4★" },
              { id: "3", label: "3★" },
            ]}
            selected={starFilter}
            onSelect={setStarFilter}
          />
          <div className="flex-1" />
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => navigate("/coaches")}
            className="border-border hover:border-primary/50"
            data-testid="button-search-coaches"
          >
            <Search className="h-4 w-4 mr-2" />
            Search All Coaches
          </Button>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-heading font-bold flex items-center gap-2">
              <Flame className="h-6 w-6 text-orange-500" />
              Hot Opportunities for {userPosition}s
            </h2>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => refetchDashboard()}
              className="text-muted-foreground hover:text-foreground"
              data-testid="button-refresh"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>

          {(dashboardData?.hotOpportunities?.length || 0) === 0 ? (
            <div className="game-card p-8 text-center">
              <Target className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-lg font-heading text-muted-foreground">No hot opportunities right now</p>
              <p className="text-sm text-muted-foreground mt-2">Check back soon for new openings!</p>
              <Button 
                className="mt-4 bg-primary hover:bg-primary/90"
                onClick={() => navigate("/coaches")}
              >
                Browse All Coaches
              </Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
              {dashboardData?.hotOpportunities.slice(0, 6).map((opp: any, idx: number) => (
                <div
                  key={opp.id || idx}
                  className="game-card"
                  data-testid={`card-opportunity-${opp.id || idx}`}
                >
                  <div className="game-card-header flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-heading font-bold text-foreground">{opp.schoolName}</h3>
                      </div>
                      <p className="text-sm text-muted-foreground">{opp.reason}</p>
                    </div>
                  </div>
                  <div className="game-card-body space-y-3">
                    <div className="flex gap-2">
                      <DivisionBadge division={opp.division || "FCS"} />
                      <Badge variant="outline" className="bg-secondary/50">{opp.conference}</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 border-border hover:border-primary/50"
                        onClick={() => navigate('/schools')}
                        data-testid={`button-view-${opp.id || idx}`}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        Details
                      </Button>
                      <Button
                        size="sm"
                        className="flex-1 bg-primary hover:bg-primary/90"
                        onClick={() => navigate('/coaches')}
                      >
                        <Mail className="h-4 w-4 mr-1" />
                        Contact
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <FeaturedGMs />
          <ResearchInsightsPanel />
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="game-card">
            <div className="game-card-header flex items-center justify-between">
              <h3 className="text-xl font-heading font-bold flex items-center gap-2">
                <RefreshCw className="h-5 w-5 text-blue-400" />
                Coaching Carousel
              </h3>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => refetchDashboard()}
                className="text-muted-foreground hover:text-foreground"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
            <div className="game-card-body">
              {(dashboardData?.coachingChanges?.length || 0) === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <RefreshCw className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No recent coaching changes</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-64 overflow-y-auto scrollbar-ncaa">
                  {dashboardData?.coachingChanges.slice(0, 5).map((change: any) => (
                    <div 
                      key={change.id} 
                      className="p-3 rounded-lg bg-secondary/30 border border-border/50 hover:border-primary/30 transition-colors"
                      data-testid={`card-coaching-change-${change.id}`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-foreground">{change.coachName || 'Unknown Coach'}</p>
                          <p className="text-sm text-muted-foreground">
                            {change.fromSchool || '?'} → {change.toSchool || '?'}
                          </p>
                          <div className="flex gap-2 mt-2">
                            <PositionBadge position={change.position || "HC"} />
                          </div>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {change.createdAt && formatDistanceToNow(new Date(change.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              <Button 
                variant="link" 
                className="w-full mt-4 text-primary" 
                onClick={() => navigate('/intel')}
              >
                View All Coaching News
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
          
          <div className="game-card">
            <div className="game-card-header flex items-center justify-between">
              <h3 className="text-xl font-heading font-bold flex items-center gap-2">
                <TrendingDown className="h-5 w-5 text-purple-400" />
                Latest Portal Intel
              </h3>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => refetchDashboard()}
                className="text-muted-foreground hover:text-foreground"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
            <div className="game-card-body">
              {(dashboardData?.portalEntries?.length || 0) === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No recent portal entries</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-64 overflow-y-auto scrollbar-ncaa">
                  {dashboardData?.portalEntries.slice(0, 5).map((entry: any) => (
                    <div 
                      key={entry.id} 
                      className="p-3 rounded-lg bg-secondary/30 border border-border/50 hover:border-primary/30 transition-colors"
                      data-testid={`card-portal-entry-${entry.id}`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-foreground">{entry.playerName}</p>
                          <p className="text-sm text-muted-foreground">
                            {entry.fromSchool} → {entry.toSchool || 'Portal'}
                          </p>
                          <div className="flex gap-2 mt-2">
                            <PositionBadge position={entry.position || "ATH"} />
                          </div>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {entry.createdAt && formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              <Button 
                variant="link" 
                className="w-full mt-4 text-primary" 
                onClick={() => navigate('/portal-tracker')}
              >
                View All Portal Activity
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>

        {watchlist.length > 0 && (
          <div className="game-card">
            <div className="game-card-header flex items-center justify-between">
              <h3 className="text-xl font-heading font-bold flex items-center gap-2">
                <Heart className="h-5 w-5 text-red-400 fill-current" />
                Your Watchlist
              </h3>
              <Badge className="bg-primary/20 text-primary border-0">
                {watchlist.length} Schools
              </Badge>
            </div>
            <div className="game-card-body">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {watchlist.slice(0, 6).map((item) => (
                  <div 
                    key={item.id}
                    className="p-3 rounded-lg bg-secondary/30 border border-border/50 hover:border-primary/30 transition-colors cursor-pointer"
                    onClick={() => navigate('/schools')}
                    data-testid={`watchlist-item-${item.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                        <School className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground text-sm">{item.school?.name}</p>
                        <p className="text-xs text-muted-foreground">{item.school?.conference}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {watchlist.length > 6 && (
                <Button 
                  variant="link" 
                  className="w-full mt-4 text-primary" 
                  onClick={() => navigate('/schools')}
                >
                  View All {watchlist.length} Schools
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              )}
            </div>
          </div>
        )}

        <ChatWidget />
      </motion.div>
    </Layout>
  );
}
