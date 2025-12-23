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
  Settings
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ChatWidget from "@/components/ChatWidget";
import FeaturedGMs from "@/components/FeaturedGMs";
import GmailConnect from "@/components/GmailConnect";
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

const positionColors: Record<string, string> = {
  QB: "bg-red-100 text-red-800",
  RB: "bg-orange-100 text-orange-800",
  WR: "bg-yellow-100 text-yellow-800",
  TE: "bg-lime-100 text-lime-800",
  OL: "bg-green-100 text-green-800",
  DL: "bg-teal-100 text-teal-800",
  LB: "bg-cyan-100 text-cyan-800",
  DB: "bg-blue-100 text-blue-800",
  K: "bg-indigo-100 text-indigo-800",
  P: "bg-purple-100 text-purple-800",
};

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
  
  // Profile form state
  const [position, setPosition] = useState("");
  const [currentSchool, setCurrentSchool] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [selectedDivisions, setSelectedDivisions] = useState<string[]>(["FBS"]);

  // Fetch user profile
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

  // Fetch dashboard data
  const { data: dashboardData, isLoading: dashboardLoading, refetch: refetchDashboard } = useQuery<DashboardData>({
    queryKey: ['/api/dashboard', userPosition],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard?position=${userPosition}`);
      if (!res.ok) throw new Error('Failed to fetch dashboard');
      return res.json();
    },
  });

  // Fetch watchlist
  const { data: watchlistData } = useQuery({
    queryKey: ['/api/watchlist'],
    queryFn: async () => {
      const res = await fetch('/api/watchlist', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch watchlist');
      return res.json();
    },
    enabled: !!user,
  });

  const watchlist = (watchlistData?.watchlist || []) as WatchlistItem[];

  // Save profile mutation
  const saveProfileMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/user-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to save profile');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-profile'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard'] });
      setShowProfileModal(false);
    },
  });

  // Show profile modal for first-time users
  useEffect(() => {
    if (user && !profileLoading && !userProfile && !showProfileModal) {
      // Small delay to prevent flash
      const timer = setTimeout(() => setShowProfileModal(true), 500);
      return () => clearTimeout(timer);
    }
  }, [user, profileLoading, userProfile, showProfileModal]);

  // Load profile data into form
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

  const handleManageSubscription = async () => {
    try {
      const res = await fetch('/api/customer-portal', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      console.error('Portal error:', error);
    }
  };

  // Prepare bar chart data
  const barData = (dashboardData?.conferenceStats || [])
    .filter(c => c.conference)
    .slice(0, 6)
    .map(c => ({
      name: c.conference || 'Unknown',
      value: c.count,
    }));

  const maxBarValue = Math.max(...barData.map(d => d.value), 1);

  if (authLoading || dashboardLoading) {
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
      {/* Profile Setup Modal */}
      <Dialog open={showProfileModal} onOpenChange={setShowProfileModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <span>Set Up Your Profile</span>
            </DialogTitle>
            <DialogDescription>
              Tell us about yourself so we can show you relevant opportunities
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 pt-2">
            <div>
              <Label>Your Position</Label>
              <Select value={position} onValueChange={setPosition}>
                <SelectTrigger data-testid="select-position">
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
              />
            </div>
            
            <div>
              <Label>Eligibility</Label>
              <Select value={eligibility} onValueChange={setEligibility}>
                <SelectTrigger data-testid="select-eligibility">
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
                  <Badge
                    key={div}
                    variant={selectedDivisions.includes(div) ? 'default' : 'outline'}
                    className={`cursor-pointer transition-colors ${
                      selectedDivisions.includes(div) 
                        ? 'bg-primary text-white hover:bg-primary/90' 
                        : 'hover:bg-gray-100'
                    }`}
                    onClick={() => toggleDivision(div)}
                    data-testid={`badge-division-${div}`}
                  >
                    {div}
                  </Badge>
                ))}
              </div>
            </div>
            
            <Button 
              onClick={handleSaveProfile} 
              className="w-full bg-primary text-white hover:bg-primary/90"
              disabled={!position || saveProfileMutation.isPending}
              data-testid="button-save-profile"
            >
              {saveProfileMutation.isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
              ) : (
                'Save & View Opportunities'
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
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-heading font-bold text-foreground">Your Portal Command Center</h1>
            <p className="text-muted-foreground mt-1">
              {userProfile?.position 
                ? `Personalized opportunities for ${userProfile.position}s` 
                : 'Real-time intelligence for the 2025-2026 Cycle'}
            </p>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowProfileModal(true)}
              data-testid="button-edit-profile"
            >
              <Settings className="mr-2 h-4 w-4" /> Edit Profile
            </Button>
            {user && (
              hasActiveSubscription ? (
                <Badge className="bg-primary text-white px-3 py-1 flex items-center">
                  <Crown className="h-3 w-3 mr-1" /> Premium
                </Badge>
              ) : (
                <Link href="/pricing">
                  <Button size="sm" className="bg-primary hover:bg-primary/90" data-testid="button-upgrade">
                    <Crown className="h-3 w-3 mr-1" /> Upgrade
                  </Button>
                </Link>
              )
            )}
          </div>
        </div>

        {/* Top Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* Transfer Window Countdown */}
          <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200">
            <CardContent className="p-4 text-center">
              <Calendar className="h-6 w-6 mx-auto mb-2 text-yellow-600" />
              <p className="text-3xl font-bold text-yellow-700" data-testid="text-days-until-portal">
                {dashboardData?.stats.daysUntilPortal || 0}
              </p>
              <p className="text-sm text-yellow-600">Days Until Portal Opens</p>
              <p className="text-xs text-muted-foreground">Jan 2 - Jan 16, 2026</p>
            </CardContent>
          </Card>
          
          {/* Opportunities at Your Position */}
          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
            <CardContent className="p-4 text-center">
              <Target className="h-6 w-6 mx-auto mb-2 text-green-600" />
              <p className="text-3xl font-bold text-green-700" data-testid="text-position-opportunities">
                {dashboardData?.stats.positionOpportunitiesCount || 0}
              </p>
              <p className="text-sm text-green-600">{userPosition} Opportunities</p>
              <p className="text-xs text-muted-foreground">Schools lost {userPosition}s recently</p>
            </CardContent>
          </Card>
          
          {/* Recent Coaching Changes */}
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
            <CardContent className="p-4 text-center">
              <Users className="h-6 w-6 mx-auto mb-2 text-blue-600" />
              <p className="text-3xl font-bold text-blue-700" data-testid="text-coaching-changes">
                {dashboardData?.stats.coachingChangesCount || 0}
              </p>
              <p className="text-sm text-blue-600">Coaching Changes</p>
              <p className="text-xs text-muted-foreground">Last 7 days</p>
            </CardContent>
          </Card>
          
          {/* Your Watchlist */}
          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
            <CardContent className="p-4 text-center">
              <Star className="h-6 w-6 mx-auto mb-2 text-purple-600" />
              <p className="text-3xl font-bold text-purple-700" data-testid="text-watchlist-count">
                {watchlist.length}
              </p>
              <p className="text-sm text-purple-600">Schools Watching</p>
              <p className="text-xs text-muted-foreground">
                <Link href="/schools" className="underline hover:text-purple-600">Browse Schools</Link>
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Hot Opportunities Section */}
        <Card className="border-orange-200 bg-gradient-to-r from-orange-50 to-yellow-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-orange-500" />
              Hot Opportunities for {userPosition}s
            </CardTitle>
            <CardDescription>
              Schools that recently lost players at your position or hired new coaches
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(dashboardData?.hotOpportunities?.length || 0) === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                No hot opportunities right now. Check back soon!
              </p>
            ) : (
              <div className="space-y-3">
                {dashboardData?.hotOpportunities.slice(0, 5).map((opp: any) => (
                  <div
                    key={opp.id}
                    className="flex items-center justify-between p-3 bg-white rounded-lg border shadow-sm hover:shadow-md transition-shadow"
                    data-testid={`card-opportunity-${opp.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                        <School className="h-5 w-5 text-orange-600" />
                      </div>
                      <div>
                        <h4 className="font-semibold">{opp.schoolName}</h4>
                        <p className="text-sm text-muted-foreground">{opp.reason}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{opp.conference}</Badge>
                      <Badge className="bg-orange-100 text-orange-800">{opp.opportunityType}</Badge>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => navigate('/schools')}
                        data-testid={`button-view-opportunity-${opp.id}`}
                      >
                        View
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            <div className="mt-4 text-center">
              <Button variant="link" onClick={() => navigate('/portal-tracker')} data-testid="link-view-portal-tracker">
                View All Portal Activity
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Featured GMs & Directors */}
        <FeaturedGMs />

        {/* Two Column Layout - Coaching Carousel & Latest Portal Intel */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Coaching Carousel */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <RefreshCw className="h-5 w-5" />
                  Coaching Carousel
                </span>
                <Button variant="ghost" size="sm" onClick={() => refetchDashboard()} data-testid="button-refresh-coaching">
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </CardTitle>
              <CardDescription>Recent coaching changes = new opportunities</CardDescription>
            </CardHeader>
            <CardContent>
              {(dashboardData?.coachingChanges?.length || 0) === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <RefreshCw className="h-8 w-8 mx-auto mb-2" />
                  <p>No recent coaching changes</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {dashboardData?.coachingChanges.map((change: any) => (
                    <div key={change.id} className="p-3 border rounded-lg" data-testid={`card-coaching-change-${change.id}`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold">{change.coachName || 'Unknown Coach'}</p>
                          <p className="text-sm text-muted-foreground">
                            {change.fromSchool || '?'} → {change.toSchool || '?'}
                          </p>
                          <Badge variant="outline" className="mt-1">
                            {change.position || change.extractionType}
                          </Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {change.createdAt && formatDistanceToNow(new Date(change.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              <Button variant="link" className="w-full mt-2" onClick={() => navigate('/intel')} data-testid="link-view-coaching-news">
                View All Coaching News
              </Button>
            </CardContent>
          </Card>
          
          {/* Latest Portal Intel */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <TrendingDown className="h-5 w-5" />
                  Latest Portal Intel
                </span>
                <Button variant="ghost" size="sm" onClick={() => refetchDashboard()} data-testid="button-refresh-portal">
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </CardTitle>
              <CardDescription>Recent players entering the portal</CardDescription>
            </CardHeader>
            <CardContent>
              {(dashboardData?.portalEntries?.length || 0) === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-8 w-8 mx-auto mb-2" />
                  <p>No recent portal entries</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {dashboardData?.portalEntries.map((entry: any) => (
                    <div key={entry.id} className="p-3 border rounded-lg" data-testid={`card-portal-entry-${entry.id}`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold">{entry.playerName}</p>
                          <p className="text-sm text-muted-foreground">
                            {entry.fromSchool} → {entry.toSchool || 'Portal'}
                          </p>
                          <Badge className={positionColors[entry.position] || 'bg-gray-100 text-gray-800'}>
                            {entry.position || 'Unknown'}
                          </Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {entry.createdAt && formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              <Button variant="link" className="w-full mt-2" onClick={() => navigate('/portal-tracker')} data-testid="link-view-portal">
                View Portal Tracker
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Connections Section */}
        {user && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <GmailConnect />
          </div>
        )}

        {/* Market Composition & Watchlist Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Market Composition */}
          <Card>
            <CardHeader>
              <CardTitle>Market Composition</CardTitle>
              <CardDescription>Coaches in database by division</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {barData.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">No data available</p>
                ) : (
                  barData.map((conf) => (
                    <div key={conf.name} className="flex items-center gap-3">
                      <span className="w-16 text-sm font-medium truncate">{conf.name}</span>
                      <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                        <div
                          className="bg-primary h-full rounded-full transition-all"
                          style={{ width: `${(conf.value / maxBarValue) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm text-muted-foreground w-12 text-right">
                        {conf.value}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
          
          {/* Your Watchlist */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Star className="h-5 w-5 text-yellow-500" />
                  Your Watchlist
                </span>
                <Button variant="outline" size="sm" onClick={() => navigate('/schools')} data-testid="button-manage-watchlist">
                  Manage
                </Button>
              </CardTitle>
              <CardDescription>Schools you're tracking</CardDescription>
            </CardHeader>
            <CardContent>
              {watchlist.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Star className="h-8 w-8 mx-auto mb-2" />
                  <p>No schools in watchlist yet</p>
                  <Button variant="link" onClick={() => navigate('/schools')} data-testid="link-browse-schools">
                    Browse Schools
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {watchlist.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-2 border rounded-lg"
                      data-testid={`card-watchlist-${item.id}`}
                    >
                      <div>
                        <p className="font-medium">{item.school?.name || 'Unknown School'}</p>
                        <p className="text-xs text-muted-foreground">{item.school?.conference || 'No conference'}</p>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => navigate('/schools')} data-testid={`button-view-school-${item.id}`}>
                        View
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>
      <ChatWidget />
    </Layout>
  );
}
