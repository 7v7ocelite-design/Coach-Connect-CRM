import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import Layout from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Search,
  Filter,
  Mail,
  Phone,
  Twitter,
  MoreHorizontal,
  Lock,
  Pencil,
  BarChart3,
  Heart,
  MapPin,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Trash2,
  Eye,
  Send,
  Target,
  X,
  Loader2,
  Zap,
  Gamepad2,
  List,
  Map as MapIcon,
  MessageSquare,
  Users,
} from "lucide-react";
import { HeaderStatPill } from "@/components/ncaa";
import CoachContactButtons from "@/components/CoachContactButtons";
import CoachActionCenter from "@/components/CoachActionCenter";
import CoachInteractionTimeline from "@/components/CoachInteractionTimeline";
import QuickEditCoachModal from "@/components/QuickEditCoachModal";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { type Coach } from "@shared/schema";
import ChatWidget from "@/components/ChatWidget";
import RosterAnalysisModal from "@/components/RosterAnalysisModal";
import UpgradeModal from "@/components/UpgradeModal";
import SchoolProfileModal from "@/components/SchoolProfileModal";
import SchoolMapView from "@/components/SchoolMapView";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

const FREE_SAVE_LIMIT = 3;

// Clean school names that have extra text from Green Book parsing
const cleanSchoolName = (name: string | null | undefined): string => {
  if (!name) return '';
  const stopWords = ['Nickname', 'Level Of Play', 'Conference', 'Colors', 'NCAA', 'NAIA'];
  let cleaned = name;
  for (const word of stopWords) {
    const idx = cleaned.indexOf(word);
    if (idx > 0) {
      cleaned = cleaned.substring(0, idx).trim();
    }
  }
  return cleaned;
};

export default function CoachDatabase() {
  const [location, setLocation] = useLocation();
  const searchString = useSearch();
  const urlParams = new URLSearchParams(searchString);
  const initialState = urlParams.get("state") || "";
  const initialSearch = urlParams.get("search") || "";
  const initialView = urlParams.get("view") === "map" ? "map" : "list";
  
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [stateFilter, setStateFilter] = useState(initialState);
  const [divisionFilter, setDivisionFilter] = useState("");
  const [positionFilter, setPositionFilter] = useState("");
  const [gmOnlyFilter, setGmOnlyFilter] = useState(false);
  const [viewMode, setViewModeState] = useState<"list" | "map">(initialView);

  const setViewMode = (mode: "list" | "map") => {
    setViewModeState(mode);
    const params = new URLSearchParams(searchString);
    if (mode === "map") {
      params.set("view", "map");
    } else {
      params.delete("view");
    }
    const newSearch = params.toString();
    setLocation(`/database${newSearch ? `?${newSearch}` : ""}`);
  };
  const [editCoach, setEditCoach] = useState<Coach | null>(null);
  const [deleteCoach, setDeleteCoach] = useState<Coach | null>(null);
  const [rosterCoach, setRosterCoach] = useState<Coach | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileDismissed, setProfileDismissed] = useState(false);
  const [position, setPosition] = useState("");
  const [currentSchool, setCurrentSchool] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [selectedDivisions, setSelectedDivisions] = useState<string[]>(["FBS"]);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const stateFromUrl = params.get("state");
    const searchFromUrl = params.get("search");
    const viewFromUrl = params.get("view");
    if (stateFromUrl) {
      setStateFilter(stateFromUrl);
    }
    if (searchFromUrl !== null) {
      setSearchTerm(searchFromUrl);
    }
    setViewModeState(viewFromUrl === "map" ? "map" : "list");
  }, [searchString]);

  // Fetch user activity stats
  const { data: activityStats, refetch: refetchStats } = useQuery<{ viewedCount: number; savedCount: number; contactedCount: number }>({
    queryKey: ["/api/user/activity-stats"],
    queryFn: async () => {
      const res = await fetch("/api/user/activity-stats", { credentials: "include" });
      return res.json();
    },
  });

  const { data: meData } = useQuery({
    queryKey: ["/api/me"],
    queryFn: async () => {
      const res = await fetch("/api/me", { credentials: "include" });
      return res.json();
    },
  });
  const hasActiveSubscription = meData?.hasActiveSubscription || false;
  const isAdmin = meData?.user?.isAdmin || meData?.user?.email === 'info@ocelitefootball.com';
  const isLoggedIn = !!meData?.user;

  // Fetch user profile to check if completed
  const { data: profileData, isLoading: profileLoading } = useQuery({
    queryKey: ['/api/user-profile'],
    queryFn: async () => {
      const res = await fetch('/api/user-profile', { credentials: 'include' });
      if (!res.ok) return { profile: null };
      return res.json();
    },
    enabled: isLoggedIn,
  });
  const userProfile = profileData?.profile;
  const hasProfile = !!userProfile?.position;

  // Fetch user notes for team note badges on coach cards
  const { data: userNotesData } = useQuery<{ id: number; note: string; relatedCoachId: number | null }[]>({
    queryKey: ['/api/user/notes'],
    queryFn: async () => {
      const res = await fetch('/api/user/notes', { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isLoggedIn,
  });

  // Build coachId → note map for team note badges
  const coachNoteMap = new Map<string, string>();
  if (userNotesData) {
    for (const note of userNotesData) {
      if (note.relatedCoachId && note.note) {
        coachNoteMap.set(String(note.relatedCoachId), note.note);
      }
    }
  }

  // Show profile banner only if: logged in, no profile, not admin, not dismissed
  const showProfileBanner = isLoggedIn && !hasProfile && !profileLoading && !isAdmin && !profileDismissed;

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

  const saveProfileMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/user-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to save profile');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user-profile'] });
      setShowProfileModal(false);
      toast({
        title: "Profile saved!",
        description: "Check out your personalized matches in My Matches.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error saving profile",
        description: error.message,
        variant: "destructive",
      });
    },
  });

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

  // Fetch saved coach IDs
  const { data: savedCoachData } = useQuery<{ ids: string[] }>({
    queryKey: ["/api/saved-coaches/ids"],
    queryFn: async () => {
      const res = await fetch("/api/saved-coaches/ids", { credentials: "include" });
      return res.json();
    },
  });
  const savedCoachIds = new Set(savedCoachData?.ids || []);

  // Save coach mutation with limit check for free users
  const saveMutation = useMutation({
    mutationFn: async (coachId: string) => {
      // Check save limit for free users
      if (!hasActiveSubscription && savedCoachIds.size >= FREE_SAVE_LIMIT) {
        throw new Error("SAVE_LIMIT_REACHED");
      }
      
      const res = await fetch("/api/saved-coaches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ coachId }),
      });
      if (!res.ok) {
        const data = await res.json();
        if (data.requiresLogin) {
          window.location.href = "/login";
          throw new Error("Login required");
        }
        if (data.limitReached) {
          throw new Error("SAVE_LIMIT_REACHED");
        }
        throw new Error("Failed to save coach");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/saved-coaches/ids"] });
      toast({
        title: "✓ Saved to My Board",
        description: (
          <div className="flex items-center gap-2">
            <span>Coach added successfully.</span>
            <a href="/my-board" className="text-[#D4A843] hover:underline font-medium">View My Board →</a>
          </div>
        ),
      });
      fetch('/api/user/update-saved-count', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ delta: 1 }),
      }).then(() => refetchStats());
    },
    onError: (error: Error) => {
      if (error.message === "SAVE_LIMIT_REACHED") {
        setShowUpgradeModal(true);
        toast({
          title: "Save limit reached",
          description: "Upgrade to Pipeline Plus to save unlimited coaches!",
        });
      }
    },
  });

  // Unsave coach mutation
  const unsaveMutation = useMutation({
    mutationFn: async (coachId: string) => {
      const res = await fetch(`/api/saved-coaches/${coachId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to unsave coach");
      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/saved-coaches/ids"] });
      toast({
        title: "Removed from My Board",
        description: "Coach has been removed from your saved list.",
      });
      fetch('/api/user/update-saved-count', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ delta: -1 }),
      }).then(() => refetchStats());
    },
  });

  // Track coach view
  const trackView = async (coachId: string) => {
    await fetch(`/api/user/track-view/${coachId}`, {
      method: 'POST',
      credentials: 'include',
    });
    refetchStats();
  };

  // Track coach contact
  const trackContact = async (coachId: string) => {
    await fetch(`/api/user/track-contact/${coachId}`, {
      method: 'POST',
      credentials: 'include',
    });
    refetchStats();
  };

  // Delete coach mutation (admin only)
  const deleteMutation = useMutation({
    mutationFn: async (coachId: string) => {
      const res = await fetch(`/api/coaches/${coachId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete coach");
      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coaches/search"] });
      setDeleteCoach(null);
      toast({
        title: "Coach deleted",
        description: "The coach has been removed from the database.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete coach. Please try again.",
        variant: "destructive",
      });
    },
  });

  const { data: searchResult, isLoading } = useQuery<{ total: number; coaches: Coach[] }>({
    queryKey: [
      "/api/coaches/search",
      searchTerm,
      stateFilter,
      divisionFilter,
      positionFilter,
      gmOnlyFilter,
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.append("q", searchTerm);
      if (stateFilter && stateFilter !== "all")
        params.append("state", stateFilter);
      if (divisionFilter && divisionFilter !== "all")
        params.append("division", divisionFilter);
      if (positionFilter && positionFilter !== "all")
        params.append("position", positionFilter);
      if (gmOnlyFilter)
        params.append("gmOnly", "true");
      const res = await fetch(`/api/coaches/search?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch coaches");
      return res.json();
    },
  });
  
  const coaches = searchResult?.coaches || [];
  const totalCount = searchResult?.total || 0;

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Coach> }) => {
      const res = await fetch(`/api/coaches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update coach");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coaches/search"] });
    },
  });

  const handleSaveEdit = (data: { email: string; phone: string; divisionLevel?: string }) => {
    if (!editCoach) return;
    updateMutation.mutate({ id: editCoach.id, data });
    setEditCoach(null);
    toast({
      title: "Coach updated",
      description: "The coach details have been saved.",
    });
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-heading font-bold text-gray-900">Coach Database</h1>
            <p className="text-gray-600">
              Access premium contact information for <span className="text-[#8B6914] font-semibold">FBS/FCS Staff</span>
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <HeaderStatPill
              icon={<Eye className="h-4 w-4" />}
              label="Viewed"
              value={activityStats?.viewedCount || 0}
              color="blue"
            />
            <HeaderStatPill
              icon={<Heart className="h-4 w-4" />}
              label="Saved"
              value={activityStats?.savedCount || 0}
              color="coral"
            />
            <HeaderStatPill
              icon={<Send className="h-4 w-4" />}
              label="Contacted"
              value={activityStats?.contactedCount || 0}
              color="green"
            />
            {isAdmin && (
              <Button className="bg-foreground text-background hover:bg-foreground/90">
                Add New Coach
              </Button>
            )}
          </div>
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
                Want to see schools looking for YOUR position?
              </p>
              <p className="text-xs text-muted-foreground">
                Complete your profile to get personalized match recommendations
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

        {/* Filter Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* GM Only Toggle */}
          <div className="flex items-center gap-2 bg-gradient-to-r from-amber-50 to-white border-2 border-amber-200 rounded-md px-3 py-2">
            <input
              type="checkbox"
              id="gm-filter"
              checked={gmOnlyFilter}
              onChange={(e) => setGmOnlyFilter(e.target.checked)}
              className="h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
              data-testid="checkbox-gm-filter"
            />
            <label htmlFor="gm-filter" className="text-sm font-medium text-amber-800 cursor-pointer">
              GMs & Directors Only
            </label>
          </div>

          {/* Division Filter */}
          <Select value={divisionFilter} onValueChange={setDivisionFilter}>
            <SelectTrigger data-testid="select-division">
              <SelectValue placeholder="All Divisions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Divisions</SelectItem>
              <SelectItem value="FBS">FBS</SelectItem>
              <SelectItem value="FCS">FCS</SelectItem>
              <SelectItem value="D2">D2</SelectItem>
              <SelectItem value="D3">D3</SelectItem>
              <SelectItem value="NAIA">NAIA</SelectItem>
              <SelectItem value="High Academic">High Academic</SelectItem>
            </SelectContent>
          </Select>

          {/* State Filter */}
          <Select value={stateFilter} onValueChange={setStateFilter}>
            <SelectTrigger data-testid="select-state">
              <SelectValue placeholder="All States" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All States</SelectItem>
              <SelectItem value="AL">Alabama</SelectItem>
              <SelectItem value="AK">Alaska</SelectItem>
              <SelectItem value="AZ">Arizona</SelectItem>
              <SelectItem value="AR">Arkansas</SelectItem>
              <SelectItem value="CA">California</SelectItem>
              <SelectItem value="CO">Colorado</SelectItem>
              <SelectItem value="CT">Connecticut</SelectItem>
              <SelectItem value="DE">Delaware</SelectItem>
              <SelectItem value="FL">Florida</SelectItem>
              <SelectItem value="GA">Georgia</SelectItem>
              <SelectItem value="HI">Hawaii</SelectItem>
              <SelectItem value="ID">Idaho</SelectItem>
              <SelectItem value="IL">Illinois</SelectItem>
              <SelectItem value="IN">Indiana</SelectItem>
              <SelectItem value="IA">Iowa</SelectItem>
              <SelectItem value="KS">Kansas</SelectItem>
              <SelectItem value="KY">Kentucky</SelectItem>
              <SelectItem value="LA">Louisiana</SelectItem>
              <SelectItem value="ME">Maine</SelectItem>
              <SelectItem value="MD">Maryland</SelectItem>
              <SelectItem value="MA">Massachusetts</SelectItem>
              <SelectItem value="MI">Michigan</SelectItem>
              <SelectItem value="MN">Minnesota</SelectItem>
              <SelectItem value="MS">Mississippi</SelectItem>
              <SelectItem value="MO">Missouri</SelectItem>
              <SelectItem value="MT">Montana</SelectItem>
              <SelectItem value="NE">Nebraska</SelectItem>
              <SelectItem value="NV">Nevada</SelectItem>
              <SelectItem value="NH">New Hampshire</SelectItem>
              <SelectItem value="NJ">New Jersey</SelectItem>
              <SelectItem value="NM">New Mexico</SelectItem>
              <SelectItem value="NY">New York</SelectItem>
              <SelectItem value="NC">North Carolina</SelectItem>
              <SelectItem value="ND">North Dakota</SelectItem>
              <SelectItem value="OH">Ohio</SelectItem>
              <SelectItem value="OK">Oklahoma</SelectItem>
              <SelectItem value="OR">Oregon</SelectItem>
              <SelectItem value="PA">Pennsylvania</SelectItem>
              <SelectItem value="RI">Rhode Island</SelectItem>
              <SelectItem value="SC">South Carolina</SelectItem>
              <SelectItem value="SD">South Dakota</SelectItem>
              <SelectItem value="TN">Tennessee</SelectItem>
              <SelectItem value="TX">Texas</SelectItem>
              <SelectItem value="UT">Utah</SelectItem>
              <SelectItem value="VT">Vermont</SelectItem>
              <SelectItem value="VA">Virginia</SelectItem>
              <SelectItem value="WA">Washington</SelectItem>
              <SelectItem value="WV">West Virginia</SelectItem>
              <SelectItem value="WI">Wisconsin</SelectItem>
              <SelectItem value="WY">Wyoming</SelectItem>
            </SelectContent>
          </Select>

          {/* Position Filter */}
          <Select value={positionFilter} onValueChange={setPositionFilter}>
            <SelectTrigger data-testid="select-position">
              <SelectValue placeholder="All Positions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Positions</SelectItem>
              <SelectItem value="Head Coach">Head Coach</SelectItem>
              <SelectItem value="Offensive Coordinator">Offensive Coordinator</SelectItem>
              <SelectItem value="Defensive Coordinator">Defensive Coordinator</SelectItem>
              <SelectItem value="Position Coach">Position Coach</SelectItem>
              <SelectItem value="Recruiting">Recruiting</SelectItem>
              <SelectItem value="Operations">Operations</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Search Bar */}
        <div className="flex gap-4 items-center bg-white p-4 rounded-xl shadow-lg border-2 border-[#D4A843]/30 sticky top-20 z-10">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Smart search: Try 'D2', 'California', 'Head Coach', 'Smith Texas'..."
              className="pl-10 h-11 bg-secondary/30 border-transparent focus:bg-background"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              data-testid="input-search"
            />
          </div>
          {(searchTerm || stateFilter !== "" || divisionFilter !== "" || positionFilter !== "") && (
            <Button
              variant="ghost"
              className="h-11 px-4 text-muted-foreground hover:text-foreground"
              onClick={() => {
                setSearchTerm("");
                setStateFilter("");
                setDivisionFilter("");
                setPositionFilter("");
              }}
              data-testid="button-clear-filters"
            >
              Clear
            </Button>
          )}
          
          {/* View Toggle - Map hidden until coordinates are set up in Supabase */}
          {/* 
          <div className="flex gap-2 ml-auto">
            <Button
              variant={viewMode === "list" ? "default" : "outline"}
              size="sm"
              onClick={() => setViewMode("list")}
              className={viewMode === "list" ? "bg-primary text-white" : ""}
              data-testid="button-view-list"
            >
              <List className="h-4 w-4 mr-1" />
              List
            </Button>
            <Button
              variant={viewMode === "map" ? "default" : "outline"}
              size="sm"
              onClick={() => setViewMode("map")}
              className={viewMode === "map" ? "bg-primary text-white" : ""}
              data-testid="button-view-map"
            >
              <MapIcon className="h-4 w-4 mr-1" />
              Map
            </Button>
          </div>
          */}
        </div>

        {/* Results Count */}
        {!isLoading && viewMode === "list" && (
          <div className="text-sm text-muted-foreground">
            Showing <span className="font-semibold text-foreground">{totalCount.toLocaleString()}</span> coaches
            {(searchTerm || stateFilter || divisionFilter || positionFilter) && " matching your criteria"}
          </div>
        )}

        {/* Map View - Hidden until coordinates are set up in Supabase */}
        {/* viewMode === "map" ? (
          <SchoolMapView 
            onSelectState={(abbr) => setStateFilter(abbr)} 
            currentStateFilter={stateFilter}
            isPremium={hasActiveSubscription || isAdmin}
            onShowUpgradeModal={() => setShowUpgradeModal(true)}
          />
        ) : */ isLoading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading coaches...
          </div>
        ) : coaches.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            No coaches found
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {coaches.map((coach, index) => (
              <CoachCard
                key={coach.id}
                coach={coach}
                index={index}
                onEdit={() => setEditCoach(coach)}
                onDelete={() => setDeleteCoach(coach)}
                onViewRoster={() => setRosterCoach(coach)}
                hasActiveSubscription={hasActiveSubscription}
                isAdmin={isAdmin}
                isSaved={savedCoachIds.has(coach.id)}
                isLoggedIn={isLoggedIn}
                userProfile={userProfile}
                onSave={() => saveMutation.mutate(coach.id)}
                onUnsave={() => unsaveMutation.mutate(coach.id)}
                onShowUpgradeModal={() => setShowUpgradeModal(true)}
                savedCount={savedCoachIds.size}
                onSelectSchool={setSelectedSchool}
                onTrackView={trackView}
                onTrackContact={trackContact}
                teamNote={coachNoteMap.get(coach.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <Dialog open={!!editCoach} onOpenChange={() => setEditCoach(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Coach Details</DialogTitle>
            <DialogDescription>
              Update contact information manually. Changes are saved to
              database.
            </DialogDescription>
          </DialogHeader>
          {editCoach && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                handleSaveEdit({
                  email: formData.get("email") as string,
                  phone: formData.get("phone") as string,
                  divisionLevel: formData.get("divisionLevel") as string,
                });
              }}
            >
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="email" className="text-right">
                    Email
                  </Label>
                  <Input
                    id="email"
                    name="email"
                    defaultValue={editCoach.email || ""}
                    className="col-span-3"
                    data-testid="input-edit-email"
                  />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="phone" className="text-right">
                    Phone
                  </Label>
                  <Input
                    id="phone"
                    name="phone"
                    defaultValue={editCoach.phone || ""}
                    className="col-span-3"
                    data-testid="input-edit-phone"
                  />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="divisionLevel" className="text-right">
                    Division
                  </Label>
                  <select
                    id="divisionLevel"
                    name="divisionLevel"
                    defaultValue={editCoach.divisionLevel || ""}
                    className="col-span-3 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                    data-testid="select-edit-division"
                  >
                    <option value="">Select Division</option>
                    <option value="FBS">FBS</option>
                    <option value="FCS">FCS</option>
                    <option value="D2">D2</option>
                    <option value="D3">D3</option>
                    <option value="NAIA">NAIA</option>
                    <option value="High Academic">High Academic</option>
                  </select>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" data-testid="button-save-coach">
                  Save changes
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deleteCoach} onOpenChange={() => setDeleteCoach(null)}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-red-600">Delete Coach</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong>{deleteCoach?.firstName} {deleteCoach?.lastName}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setDeleteCoach(null)}
              data-testid="button-cancel-delete"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteCoach && deleteMutation.mutate(deleteCoach.id)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Coach"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Roster Analysis Modal */}
      <RosterAnalysisModal
        open={!!rosterCoach}
        onOpenChange={() => setRosterCoach(null)}
        schoolName={rosterCoach?.schoolName || ""}
        coachName={rosterCoach ? `${rosterCoach.firstName} ${rosterCoach.lastName}` : ""}
        hasActiveSubscription={hasActiveSubscription}
      />
      
      {/* Upgrade Modal */}
      <UpgradeModal open={showUpgradeModal} onOpenChange={setShowUpgradeModal} />
      
      {/* School Profile Modal */}
      <SchoolProfileModal
        schoolName={selectedSchool || ''}
        isOpen={!!selectedSchool}
        onClose={() => setSelectedSchool(null)}
        onFilterBySchool={(name) => {
          setSearchTerm(name);
          setSelectedSchool(null);
        }}
      />
      
      {/* User Profile Modal */}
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
                <SelectTrigger className="bg-secondary border-border">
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
                className="bg-secondary border-border"
              />
            </div>
            
            <div>
              <Label>Eligibility</Label>
              <Select value={eligibility} onValueChange={setEligibility}>
                <SelectTrigger className="bg-secondary border-border">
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
      
      <ChatWidget />
    </Layout>
  );
}

function normalizeDivision(division: string | null): string {
  const upper = division?.toUpperCase() || '';
  if (upper.includes('FBS') || upper === 'NCAA I-A' || upper === 'DIVISION I-A') return 'FBS';
  if (upper.includes('FCS') || upper === 'NCAA I-AA' || upper === 'DIVISION I-AA') return 'FCS';
  if (upper.includes('II') || upper.includes('D2') || upper === 'NCAA II') return 'D2';
  if (upper.includes('III') || upper.includes('D3') || upper === 'NCAA III') return 'D3';
  if (upper.includes('NAIA')) return 'NAIA';
  if (upper.includes('JUCO') || upper.includes('JUNIOR') || upper.includes('NJCAA')) return 'JUCO';
  return upper || '';
}

// News Feed Section Component
function NewsFeedSection({ coachName, schoolName }: { coachName: string; schoolName: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['coach-news', coachName, schoolName],
    queryFn: async () => {
      const res = await fetch(`/api/coaches/news?coach=${encodeURIComponent(coachName)}&school=${encodeURIComponent(schoolName)}`);
      return res.json();
    },
    staleTime: 6 * 60 * 60 * 1000, // 6 hours
  });

  const news = data?.news || [];

  if (isLoading) {
    return (
      <div className="mt-3 pt-3 border-t border-gray-100">
        <p className="text-xs text-muted-foreground mb-2">Recent News</p>
        <div className="flex items-center justify-center py-4">
          <div className="h-5 w-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (news.length === 0) {
    return (
      <div className="mt-3 pt-3 border-t border-gray-100">
        <p className="text-xs text-muted-foreground mb-2">Recent News</p>
        <p className="text-sm text-gray-400 italic">No recent news found</p>
      </div>
    );
  }

  return (
    <div className="mt-3 pt-3 border-t border-gray-100">
      <p className="text-xs text-muted-foreground mb-2">Recent News</p>
      <div className="space-y-2">
        {news.slice(0, 3).map((item: any, idx: number) => (
          <a
            key={idx}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block bg-gray-50 rounded-lg p-3 hover:bg-gray-100 transition-colors"
            onClick={e => e.stopPropagation()}
          >
            <p className="text-sm font-medium text-gray-800 line-clamp-2">{item.title}</p>
            <p className="text-xs text-gray-500 mt-1 line-clamp-2">{item.snippet}</p>
            <div className="flex items-center justify-between mt-2 text-xs text-gray-400">
              <span className="text-primary font-medium">{item.source}</span>
              <ExternalLink className="h-3 w-3" />
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

// Twitter Feed Section Component
function TwitterFeedSection({ handle }: { handle: string }) {
  const cleanHandle = handle.replace('@', '');
  
  const { data, isLoading } = useQuery({
    queryKey: ['coach-tweets', cleanHandle],
    queryFn: async () => {
      const res = await fetch(`/api/coaches/tweets/${cleanHandle}`);
      return res.json();
    },
    staleTime: 60 * 60 * 1000, // 1 hour
  });

  const tweets = data?.tweets || [];

  if (isLoading) {
    return (
      <div className="mt-3 pt-3 border-t border-gray-100">
        <p className="text-xs text-muted-foreground mb-2">Recent Posts</p>
        <div className="flex items-center justify-center py-4">
          <div className="h-5 w-5 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (tweets.length === 0) {
    return (
      <div className="mt-3 pt-3 border-t border-gray-100">
        <p className="text-xs text-muted-foreground mb-2">Recent Posts</p>
        <p className="text-sm text-gray-400 italic">No recent posts found</p>
      </div>
    );
  }

  return (
    <div className="mt-3 pt-3 border-t border-gray-100">
      <p className="text-xs text-muted-foreground mb-2">Recent Posts</p>
      <div className="space-y-2">
        {tweets.slice(0, 3).map((tweet: any) => (
          <div key={tweet.id} className="bg-gray-50 rounded-lg p-3 text-sm">
            <p className="text-gray-700 line-clamp-3">{tweet.text}</p>
            <div className="flex items-center justify-between mt-2 text-xs text-gray-400">
              {tweet.created_at && (
                <span>{new Date(tweet.created_at).toLocaleDateString()}</span>
              )}
              {tweet.public_metrics && (
                <span>{tweet.public_metrics.like_count} likes</span>
              )}
            </div>
          </div>
        ))}
      </div>
      <a
        href={`https://twitter.com/${cleanHandle}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sky-500 text-xs hover:underline mt-2 inline-block"
        onClick={e => e.stopPropagation()}
      >
        View all on X →
      </a>
    </div>
  );
}

function getDivisionBadgeColor(division: string | null) {
  const normalized = normalizeDivision(division);
  switch (normalized) {
    case 'FBS': return 'bg-amber-500 text-white';
    case 'FCS': return 'bg-blue-500 text-white';
    case 'D2': return 'bg-green-500 text-white';
    case 'D3': return 'bg-purple-500 text-white';
    case 'NAIA': return 'bg-red-500 text-white';
    case 'JUCO': return 'bg-cyan-500 text-white';
    default: return 'bg-gray-500 text-white';
  }
}

function getEffectiveDivision(coach: any): string | null {
  return coach.schoolLevelOfPlay || coach.schoolDivision || coach.divisionLevel || null;
}

interface InterestedUser {
  id: string;
  name: string | null;
  email: string;
  position: string | null;
  subscriptionStatus: string | null;
  savedAt: string | null;
}

function InterestedUsersModal({ 
  coachId, 
  coachName, 
  open, 
  onClose 
}: { 
  coachId: string; 
  coachName: string; 
  open: boolean; 
  onClose: () => void;
}) {
  const { data: users, isLoading, error } = useQuery<InterestedUser[]>({
    queryKey: ['interested-users', coachId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/coaches/${coachId}/interested-users`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch interested users');
      return res.json();
    },
    enabled: open,
  });

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Users Interested in {coachName}</DialogTitle>
          <DialogDescription>
            Athletes who saved this coach to their board
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex-1 overflow-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : error ? (
            <div className="text-center py-8 text-red-500">
              Failed to load interested users
            </div>
          ) : !users || users.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No users have saved this coach yet
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-gray-600">Name</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-600">Email</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-600">Position</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-600">Tier</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-600">Saved</th>
                    <th className="px-3 py-2 text-left font-medium text-gray-600">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2">{user.name || '-'}</td>
                      <td className="px-3 py-2 text-gray-600">{user.email}</td>
                      <td className="px-3 py-2">{user.position || '-'}</td>
                      <td className="px-3 py-2">
                        <Badge variant={user.subscriptionStatus === 'active' ? 'default' : 'secondary'} className="text-xs">
                          {user.subscriptionStatus === 'active' ? 'Premium' : 'Free'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-gray-500 text-xs">
                        {user.savedAt ? formatDistanceToNow(new Date(user.savedAt), { addSuffix: true }) : '-'}
                      </td>
                      <td className="px-3 py-2">
                        <a
                          href={`mailto:${user.email}`}
                          className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                          data-testid={`button-email-user-${user.id}`}
                        >
                          <Mail className="h-3 w-3" />
                          Email
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        
        <DialogFooter className="border-t pt-3">
          <div className="text-xs text-gray-500">
            {users?.length || 0} interested user{users?.length !== 1 ? 's' : ''}
          </div>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CoachCard({
  coach,
  index,
  onEdit,
  onDelete,
  onViewRoster,
  hasActiveSubscription,
  isAdmin,
  isSaved,
  isLoggedIn,
  userProfile,
  onSave,
  onUnsave,
  onShowUpgradeModal,
  savedCount,
  onSelectSchool,
  onTrackView,
  onTrackContact,
  teamNote,
}: any) {
  const [expanded, setExpanded] = useState(false);
  const [hasTrackedView, setHasTrackedView] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showInterestedUsersModal, setShowInterestedUsersModal] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const canViewContacts = isAdmin || hasActiveSubscription;

  const handleExpand = () => {
    if (!expanded && !hasTrackedView) {
      onTrackView?.(coach.id);
      setHasTrackedView(true);
    }
    setExpanded(!expanded);
  };

  const handleLockedClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onShowUpgradeModal();
  };

  const handleSaveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    console.log('[SaveClick] Coach:', coach.firstName, coach.lastName);
    console.log('[SaveClick] isLoggedIn:', isLoggedIn, 'isSaved:', isSaved, 'isAdmin:', isAdmin);
    console.log('[SaveClick] savedCount:', savedCount);
    
    if (!isLoggedIn) {
      console.log('[SaveClick] Not logged in, redirecting to login');
      toast({
        title: "Login Required",
        description: "Please log in to save coaches to your board.",
      });
      window.location.href = "/login";
      return;
    }
    
    if (isSaved) {
      console.log('[SaveClick] Unsaving coach:', coach.id);
      onUnsave();
    } else {
      console.log('[SaveClick] Saving coach:', coach.id);
      onSave();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.3) }}
      data-testid={`card-coach-${coach.id}`}
    >
      <Card 
        className="bg-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer border border-gray-200 hover:border-[#D4A843] overflow-hidden group"
        onClick={handleExpand}
      >
        <CardContent className="p-5">
          {/* Header Row */}
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              {/* Coach Name + Expand Toggle + Verification Status */}
              <div className="flex items-center gap-2">
                <button 
                  onClick={(e) => { e.stopPropagation(); handleExpand(); }}
                  className="flex items-center gap-2 text-left group/name"
                  data-testid={`button-expand-name-${coach.id}`}
                >
                  <h3 className="font-bold text-xl text-gray-900 group-hover/name:text-[#8B6914] transition-colors truncate" data-testid={`text-coach-name-${coach.id}`}>
                    {coach.firstName} {coach.lastName}
                  </h3>
                  <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                  {!expanded && <span className="text-xs text-gray-400 hidden sm:inline">tap for more</span>}
                </button>
                {/* Verification Status Indicator */}
                {coach.verificationStatus === 'verified' && (
                  <span 
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-green-500 text-white text-xs" 
                    title="Verified - Recently confirmed at this school"
                    data-testid={`status-verified-${coach.id}`}
                  >
                    ✓
                  </span>
                )}
                {coach.verificationStatus === 'movement_detected' && (
                  <span 
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white text-xs animate-pulse" 
                    title="Movement Detected - Possible school change"
                    data-testid={`status-movement-${coach.id}`}
                  >
                    !
                  </span>
                )}
                {(coach.verificationStatus === 'unverified' || !coach.verificationStatus) && (
                  <span 
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-yellow-400 text-white text-xs opacity-60" 
                    title="Unverified - No recent confirmation"
                    data-testid={`status-unverified-${coach.id}`}
                  >
                    ?
                  </span>
                )}
              </div>
              
              {/* School + Division + Conference Badges */}
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span 
                  className="text-sm font-medium text-[#8B6914] hover:underline cursor-pointer truncate"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (coach.schoolName && onSelectSchool) {
                      onSelectSchool(cleanSchoolName(coach.schoolName));
                    }
                  }}
                  data-testid={`link-school-${coach.id}`}
                >
                  {cleanSchoolName(coach.schoolName) || "Unknown School"}
                </span>
                {coach.schoolNickname && (
                  <span className="text-xs text-gray-500">({coach.schoolNickname})</span>
                )}
                {getEffectiveDivision(coach) && (
                  <Badge className={`text-xs font-semibold px-2 py-0.5 ${getDivisionBadgeColor(getEffectiveDivision(coach))}`}>
                    {normalizeDivision(getEffectiveDivision(coach))}
                  </Badge>
                )}
                {coach.schoolConference && (
                  <Badge variant="outline" className="text-xs px-2 py-0.5 border-gray-300 text-gray-600">
                    {coach.schoolConference}
                  </Badge>
                )}
                {teamNote && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Badge className="text-xs px-2 py-0.5 bg-[#2D6A4F] hover:bg-[#2D6A4F]/90 text-white cursor-help">
                          <MessageSquare className="h-3 w-3 mr-1" />
                          Team Note
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        <p className="text-sm">{teamNote}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
            </div>

            {/* Save Button */}
            <Button
              variant="ghost"
              size="icon"
              className={`h-9 w-9 rounded-full transition-all duration-200 active:scale-125 ${
                isSaved 
                  ? 'text-[#D4A843] bg-[#D4A843]/10 hover:bg-[#D4A843]/20' 
                  : 'text-gray-400 hover:text-[#D4A843] hover:bg-gray-100'
              }`}
              onClick={handleSaveClick}
              title={isLoggedIn ? (isSaved ? "Remove from saved" : "Save coach") : "Log in to save coaches"}
              data-testid={`button-save-${coach.id}`}
            >
              <Heart className={`h-5 w-5 transition-transform ${isSaved ? 'fill-current scale-110' : ''}`} />
            </Button>
          </div>

          {/* Position Title */}
          <p className="text-sm text-gray-500 mb-2">
            {coach.positionTitle || "Staff"}
          </p>

          {/* State */}
          {coach.state && (
            <div className="flex items-center gap-1 text-sm text-gray-400 mb-4">
              <MapPin className="h-3.5 w-3.5" />
              <span>{coach.state}</span>
            </div>
          )}

          {/* Contact Icons Row */}
          <div className="flex items-center gap-2 pt-3 border-t border-gray-100" onClick={e => e.stopPropagation()}>
            {/* Contact Buttons - Email, Tweet, Profile */}
            {canViewContacts ? (
              <CoachContactButtons
                coach={{
                  firstName: coach.firstName || '',
                  lastName: coach.lastName || '',
                  email: coach.email,
                  twitter: coach.socialMedia || coach.twitter,
                  phone: isAdmin ? coach.phone : null,
                  schoolName: coach.schoolName,
                }}
                size="sm"
                showLabels={false}
              />
            ) : (
              <>
                <button 
                  onClick={handleLockedClick}
                  className="h-9 w-9 rounded-full bg-amber-50 flex items-center justify-center hover:bg-amber-100 transition-colors cursor-pointer"
                  title="Upgrade to see contact info"
                  data-testid={`button-locked-email-${coach.id}`}
                >
                  <Lock className="h-4 w-4 text-amber-500" />
                </button>
                <button 
                  onClick={handleLockedClick}
                  className="h-9 w-9 rounded-full bg-amber-50 flex items-center justify-center hover:bg-amber-100 transition-colors cursor-pointer"
                  title="Upgrade to see social media"
                  data-testid={`button-locked-social-${coach.id}`}
                >
                  <Lock className="h-4 w-4 text-amber-500" />
                </button>
              </>
            )}

            {/* Spacer */}
            <div className="flex-1" />

            {/* Admin/Roster Actions */}
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full text-gray-400 hover:text-primary hover:bg-primary/10"
              onClick={(e) => { e.stopPropagation(); onViewRoster(); }}
              data-testid={`button-roster-${coach.id}`}
            >
              <BarChart3 className="h-4 w-4" />
            </Button>

            {isAdmin && (
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50"
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                data-testid={`button-delete-${coach.id}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}

          </div>

          {/* Save to Board Button - Full Width */}
          <div className="mt-3 pt-3 border-t border-gray-100">
            <Button
              variant={isSaved ? "outline" : "default"}
              size="sm"
              className={`w-full ${
                isSaved 
                  ? 'border-primary text-primary hover:bg-primary/10' 
                  : 'bg-primary hover:bg-primary/90 text-white'
              }`}
              onClick={handleSaveClick}
              data-testid={`button-save-board-${coach.id}`}
            >
              <Heart className={`h-4 w-4 mr-2 ${isSaved ? 'fill-current' : ''}`} />
              {isSaved ? "Saved to Board" : "Save to Board"}
            </Button>
          </div>

          {/* Expanded Details */}
          {expanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 pt-4 border-t border-gray-100 space-y-3"
              onClick={e => e.stopPropagation()}
            >
              {canViewContacts ? (
                <>
                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs text-muted-foreground">Quick Actions</p>
                      {isAdmin && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowInterestedUsersModal(true);
                            }}
                            className="h-7 text-xs"
                            data-testid={`button-interested-users-${coach.id}`}
                          >
                            <Users className="h-3 w-3 mr-1" />
                            View Interest
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowEditModal(true);
                            }}
                            className="h-7 text-xs"
                            data-testid={`button-edit-coach-${coach.id}`}
                          >
                            <Pencil className="h-3 w-3 mr-1" />
                            Edit
                          </Button>
                        </div>
                      )}
                    </div>
                    <CoachActionCenter 
                      coach={{
                        id: coach.id,
                        firstName: coach.firstName,
                        lastName: coach.lastName,
                        email: coach.email,
                        twitter: coach.socialMedia || coach.twitter,
                        phone: coach.phone,
                        schoolName: coach.schoolName,
                        positionTitle: coach.positionTitle,
                      }}
                      size="sm"
                      showStats={true}
                    />
                  </div>
                  {coach.email && (
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-4 w-4 text-blue-500" />
                      <span className="text-gray-600">{coach.email}</span>
                    </div>
                  )}
                  {isAdmin && coach.phone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-green-500" />
                      <span className="text-gray-600">{coach.phone}</span>
                    </div>
                  )}
                  {(coach.socialMedia || coach.twitter) && (
                    <div className="flex items-center gap-2 text-sm">
                      <svg className="h-4 w-4 text-sky-500" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                      <span className="text-gray-600">{coach.socialMedia || coach.twitter}</span>
                    </div>
                  )}
                  {!coach.email && !coach.phone && !coach.socialMedia && !coach.twitter && (
                    <p className="text-sm text-gray-400 italic">No contact information available</p>
                  )}

                  {/* Twitter Feed Section */}
                  {(coach.socialMedia || coach.twitter) && (
                    <TwitterFeedSection handle={coach.socialMedia || coach.twitter} />
                  )}

                  {/* News Feed Section */}
                  <NewsFeedSection 
                    coachName={`${coach.firstName} ${coach.lastName}`}
                    schoolName={cleanSchoolName(coach.schoolName) || 'Unknown'}
                  />
                  
                  {/* School Links Section */}
                  {(coach.schoolWebsite || coach.schoolTwitter) && (
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <p className="text-xs text-muted-foreground mb-2">School Links</p>
                      <div className="flex flex-wrap gap-2">
                        {coach.schoolWebsite && (
                          <a
                            href={coach.schoolWebsite.startsWith('http') ? coach.schoolWebsite : `https://${coach.schoolWebsite}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline bg-blue-50 px-2 py-1 rounded"
                            onClick={e => e.stopPropagation()}
                          >
                            <ExternalLink className="h-3 w-3" />
                            Athletics Website
                          </a>
                        )}
                        {coach.schoolTwitter && (
                          <a
                            href={`https://twitter.com/${coach.schoolTwitter.replace('@', '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-sky-600 hover:underline bg-sky-50 px-2 py-1 rounded"
                            onClick={e => e.stopPropagation()}
                          >
                            <Twitter className="h-3 w-3" />
                            @{coach.schoolTwitter.replace('@', '')}
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Contact History Timeline */}
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <p className="text-xs text-muted-foreground mb-2">Contact History</p>
                    <CoachInteractionTimeline 
                      coach={{ id: coach.id, firstName: coach.firstName, lastName: coach.lastName }}
                      maxHeight="200px"
                    />
                  </div>
                </>
              ) : (
                <div className="text-center py-2">
                  <button 
                    className="text-amber-600 hover:underline font-medium text-sm cursor-pointer" 
                    onClick={handleLockedClick}
                    data-testid={`button-expand-upgrade-${coach.id}`}
                  >
                    Subscribe to view full contact details
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </CardContent>
      </Card>

      <QuickEditCoachModal
        coach={{
          id: coach.id,
          firstName: coach.firstName,
          lastName: coach.lastName,
          email: coach.email,
          twitter: coach.twitter,
          phone: coach.phone,
          schoolName: coach.schoolName,
          positionTitle: coach.positionTitle,
          bio: coach.bio,
          socialMedia: coach.socialMedia,
          divisionLevel: coach.divisionLevel,
          conference: coach.conference,
        }}
        open={showEditModal}
        onOpenChange={setShowEditModal}
        onCoachUpdated={() => {
          queryClient.invalidateQueries({ queryKey: ["/api/coaches/search"] });
        }}
      />

      {isAdmin && (
        <InterestedUsersModal
          coachId={coach.id}
          coachName={`${coach.firstName} ${coach.lastName}`}
          open={showInterestedUsersModal}
          onClose={() => setShowInterestedUsersModal(false)}
        />
      )}
    </motion.div>
  );
}

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}
