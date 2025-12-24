import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Target,
  Plus,
  Trash2,
  Loader2,
  School,
  AlertCircle,
  Check,
  Filter,
  Twitter,
  Newspaper,
  Users,
  CheckCircle,
  XCircle,
  Radar,
  Bot,
  RefreshCw,
  Zap,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type PositionNeed = {
  id: number;
  schoolName: string | null;
  division: string | null;
  conference: string | null;
  state: string | null;
  position: string | null;
  needLevel: string | null;
  spotsAvailable: number | null;
  minGpa: string | null;
  scholarshipAvailable: boolean | null;
  reason: string | null;
  notes: string | null;
  isActive: boolean | null;
  source: string | null;
  confidenceScore: number | null;
  aiExtracted: boolean | null;
  verified: boolean | null;
  playerName: string | null;
  detectedAt: string | null;
  createdAt: string | null;
};

type Stats = {
  bySource: { source: string; count: number }[];
  byLevel: { level: string; count: number }[];
  total: number;
  verified: number;
  aiExtracted: number;
};

const POSITIONS = [
  "QB", "RB", "WR", "TE", "OL", "OT", "OG", "C",
  "DL", "DE", "DT", "NT", "LB", "ILB", "OLB",
  "CB", "S", "FS", "SS", "DB", "K", "P", "LS", "ATH"
];

const DIVISIONS = ["FBS", "FCS", "D2", "D3", "NAIA", "JUCO"];

const NEED_LEVELS = [
  { value: "critical", label: "Critical", color: "bg-red-500" },
  { value: "high", label: "High", color: "bg-orange-500" },
  { value: "medium", label: "Medium", color: "bg-yellow-500" },
  { value: "low", label: "Low", color: "bg-green-500" },
];

const REASONS = [
  { value: "graduation", label: "Graduation" },
  { value: "transfer_out", label: "Transfer Out" },
  { value: "injury", label: "Injury" },
  { value: "depth", label: "Building Depth" },
];

const SOURCE_CONFIG: Record<string, { icon: any; label: string; color: string }> = {
  manual: { icon: Users, label: "Manual", color: "bg-gray-500" },
  twitter: { icon: Twitter, label: "Twitter", color: "bg-blue-500" },
  news: { icon: Newspaper, label: "News", color: "bg-purple-500" },
  coaching_change: { icon: RefreshCw, label: "Coaching", color: "bg-teal-500" },
  sportsdata: { icon: Zap, label: "SportsData", color: "bg-green-500" },
};

export default function PositionNeedsAdmin() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [filterPosition, setFilterPosition] = useState<string>("all");
  const [filterDivision, setFilterDivision] = useState<string>("all");
  const [filterSource, setFilterSource] = useState<string>("all");
  const [scanSchoolName, setScanSchoolName] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: needs = [], isLoading } = useQuery<PositionNeed[]>({
    queryKey: ["/api/admin/position-needs"],
    queryFn: async () => {
      const res = await fetch("/api/admin/position-needs", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: stats } = useQuery<Stats>({
    queryKey: ["/api/admin/position-needs/stats"],
    queryFn: async () => {
      const res = await fetch("/api/admin/position-needs/stats", { credentials: "include" });
      if (!res.ok) return { bySource: [], byLevel: [], total: 0, verified: 0, aiExtracted: 0 };
      return res.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/position-needs/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs/stats"] });
      toast({ title: "Position need deleted" });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async ({ id, verified }: { id: number; verified: boolean }) => {
      const res = await fetch(`/api/admin/position-needs/${id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ verified }),
      });
      if (!res.ok) throw new Error("Failed to verify");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs/stats"] });
      toast({ title: "Verification status updated" });
    },
  });

  const twitterScanMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/scan/twitter", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to run Twitter scan");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs/stats"] });
      toast({ title: "Twitter Scan Complete", description: data.message });
    },
    onError: (error: Error) => {
      toast({ title: "Scan Failed", description: error.message, variant: "destructive" });
    },
  });

  const newsScanMutation = useMutation({
    mutationFn: async (schoolName: string) => {
      const res = await fetch("/api/admin/scan/news/school", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ schoolName }),
      });
      if (!res.ok) throw new Error("Failed to scan school news");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs/stats"] });
      toast({ title: "News Scan Complete", description: data.message });
      setScanSchoolName("");
    },
    onError: (error: Error) => {
      toast({ title: "Scan Failed", description: error.message, variant: "destructive" });
    },
  });

  const bulkNewsScanMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/scan/news/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ limit: 20 }),
      });
      if (!res.ok) throw new Error("Failed to run bulk news scan");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs/stats"] });
      toast({ title: "Bulk News Scan Complete", description: data.message });
    },
    onError: (error: Error) => {
      toast({ title: "Scan Failed", description: error.message, variant: "destructive" });
    },
  });

  const sportsDataSchoolMutation = useMutation({
    mutationFn: async (schoolName: string) => {
      const res = await fetch("/api/admin/scan/sportsdata/school", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ schoolName }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to scan roster");
      }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs/stats"] });
      toast({ title: "SportsData Scan Complete", description: data.message });
      setScanSchoolName("");
    },
    onError: (error: Error) => {
      toast({ title: "Scan Failed", description: error.message, variant: "destructive" });
    },
  });

  const sportsDataBulkMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/scan/sportsdata/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ limit: 20 }),
      });
      if (!res.ok) throw new Error("Failed to run bulk roster scan");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs/stats"] });
      toast({ title: "Bulk Roster Scan Complete", description: data.message });
    },
    onError: (error: Error) => {
      toast({ title: "Scan Failed", description: error.message, variant: "destructive" });
    },
  });

  const sportsDataInjuriesMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/scan/sportsdata/injuries", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to detect injuries");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs/stats"] });
      toast({ title: "Injury Scan Complete", description: data.message });
    },
    onError: (error: Error) => {
      toast({ title: "Scan Failed", description: error.message, variant: "destructive" });
    },
  });

  const filteredNeeds = needs.filter((need) => {
    if (filterPosition !== "all" && need.position !== filterPosition) return false;
    if (filterDivision !== "all" && need.division !== filterDivision) return false;
    if (filterSource !== "all" && (need.source || "manual") !== filterSource) return false;
    return true;
  });

  const getNeedLevelBadge = (level: string | null) => {
    const config = NEED_LEVELS.find((n) => n.value === level) || NEED_LEVELS[2];
    return (
      <Badge className={`${config.color} text-white`}>
        {config.label}
      </Badge>
    );
  };

  const getSourceBadge = (source: string | null) => {
    const config = SOURCE_CONFIG[source || "manual"] || SOURCE_CONFIG.manual;
    const Icon = config.icon;
    return (
      <Badge className={`${config.color} text-white flex items-center gap-1`}>
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Target className="h-6 w-6 text-[#D4A843]" />
            Position Needs Manager
          </h2>
          <p className="text-gray-600 text-sm mt-1">
            Manage school position needs for opportunity matching
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#D4A843] hover:bg-[#b58d33] text-white" data-testid="button-add-need">
              <Plus className="h-4 w-4 mr-2" />
              Add Position Need
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add Position Need</DialogTitle>
              <DialogDescription>
                Add a school's position need for opportunity matching
              </DialogDescription>
            </DialogHeader>
            <AddPositionNeedForm onSuccess={() => {
              setIsAddDialogOpen(false);
              queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
              queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs/stats"] });
            }} />
          </DialogContent>
        </Dialog>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-[#D4A843]">{stats.total}</div>
              <div className="text-sm text-gray-600">Total Needs</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-blue-600">{stats.aiExtracted}</div>
              <div className="text-sm text-gray-600 flex items-center justify-center gap-1">
                <Bot className="h-3 w-3" /> AI Detected
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-green-600">{stats.verified}</div>
              <div className="text-sm text-gray-600 flex items-center justify-center gap-1">
                <CheckCircle className="h-3 w-3" /> Verified
              </div>
            </CardContent>
          </Card>
          {stats.bySource.slice(0, 2).map((s) => (
            <Card key={s.source}>
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold">{s.count}</div>
                <div className="text-sm text-gray-600 capitalize">{s.source}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Radar className="h-5 w-5 text-[#D4A843]" />
            AI-Powered Scanners
          </CardTitle>
          <CardDescription>Run scans to automatically detect position needs from various sources</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => twitterScanMutation.mutate()}
              disabled={twitterScanMutation.isPending}
              data-testid="button-scan-twitter"
            >
              {twitterScanMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Twitter className="h-4 w-4 mr-2 text-blue-500" />
              )}
              Scan Portal Twitter
            </Button>
            <Button
              variant="outline"
              onClick={() => bulkNewsScanMutation.mutate()}
              disabled={bulkNewsScanMutation.isPending}
              data-testid="button-scan-news-bulk"
            >
              {bulkNewsScanMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Newspaper className="h-4 w-4 mr-2 text-purple-500" />
              )}
              Scan Top 20 Schools (News)
            </Button>
            <Button
              variant="outline"
              onClick={() => sportsDataBulkMutation.mutate()}
              disabled={sportsDataBulkMutation.isPending}
              className="border-green-300"
              data-testid="button-scan-sportsdata-bulk"
            >
              {sportsDataBulkMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Zap className="h-4 w-4 mr-2 text-green-500" />
              )}
              Scan Rosters (SportsData)
            </Button>
            <Button
              variant="outline"
              onClick={() => sportsDataInjuriesMutation.mutate()}
              disabled={sportsDataInjuriesMutation.isPending}
              className="border-red-300"
              data-testid="button-scan-injuries"
            >
              {sportsDataInjuriesMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <AlertCircle className="h-4 w-4 mr-2 text-red-500" />
              )}
              Detect Injuries
            </Button>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Enter school name..."
              value={scanSchoolName}
              onChange={(e) => setScanSchoolName(e.target.value)}
              data-testid="input-scan-school"
            />
            <Button
              variant="outline"
              onClick={() => newsScanMutation.mutate(scanSchoolName)}
              disabled={!scanSchoolName || newsScanMutation.isPending}
              title="Scan news for this school"
              data-testid="button-scan-school-news"
            >
              {newsScanMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Newspaper className="h-4 w-4 text-purple-500" />
              )}
            </Button>
            <Button
              onClick={() => sportsDataSchoolMutation.mutate(scanSchoolName)}
              disabled={!scanSchoolName || sportsDataSchoolMutation.isPending}
              title="Scan roster data for this school"
              data-testid="button-scan-school-roster"
            >
              {sportsDataSchoolMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Zap className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-gray-500" />
          <Select value={filterPosition} onValueChange={setFilterPosition}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Position" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Positions</SelectItem>
              {POSITIONS.map((pos) => (
                <SelectItem key={pos} value={pos}>{pos}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Select value={filterDivision} onValueChange={setFilterDivision}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Division" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Divisions</SelectItem>
            {DIVISIONS.map((div) => (
              <SelectItem key={div} value={div}>{div}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterSource} onValueChange={setFilterSource}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            {Object.entries(SOURCE_CONFIG).map(([key, config]) => (
              <SelectItem key={key} value={key}>{config.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto text-sm text-gray-500">
          {filteredNeeds.length} of {needs.length} needs
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[#D4A843]" />
        </div>
      ) : filteredNeeds.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">
              No Position Needs
            </h3>
            <p className="text-gray-500 mb-4">
              Add position needs manually or run AI scanners to detect them automatically.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredNeeds.map((need) => (
            <Card key={need.id} className="hover:border-[#D4A843]/50 transition-colors" data-testid={`card-need-${need.id}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <School className="h-5 w-5 text-gray-600" />
                      <h3 className="font-bold text-lg">{need.schoolName}</h3>
                      {getNeedLevelBadge(need.needLevel)}
                      <Badge variant="outline">{need.position}</Badge>
                      {need.division && (
                        <Badge variant="secondary">{need.division}</Badge>
                      )}
                      {getSourceBadge(need.source)}
                      {need.aiExtracted && (
                        <Badge variant="outline" className="text-blue-600 border-blue-300">
                          <Bot className="h-3 w-3 mr-1" />
                          AI
                        </Badge>
                      )}
                      {need.verified ? (
                        <Badge className="bg-green-100 text-green-700 border-green-300">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      ) : need.aiExtracted ? (
                        <Badge variant="outline" className="text-orange-600 border-orange-300">
                          <XCircle className="h-3 w-3 mr-1" />
                          Unverified
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-600 flex-wrap">
                      {need.conference && <span>{need.conference}</span>}
                      {need.state && <span>{need.state}</span>}
                      {need.spotsAvailable && (
                        <span className="text-green-600 font-medium">
                          {need.spotsAvailable} spot{need.spotsAvailable > 1 ? "s" : ""} available
                        </span>
                      )}
                      {need.scholarshipAvailable && (
                        <span className="text-[#D4A843] font-medium">Scholarship</span>
                      )}
                      {need.reason && (
                        <span className="text-gray-500">
                          {REASONS.find(r => r.value === need.reason)?.label || need.reason}
                        </span>
                      )}
                      {need.confidenceScore && (
                        <span className="text-blue-600">
                          {need.confidenceScore}% confidence
                        </span>
                      )}
                      {need.playerName && (
                        <span className="text-gray-500">
                          ({need.playerName} left)
                        </span>
                      )}
                    </div>
                    {need.notes && (
                      <p className="text-sm text-gray-500 mt-2">{need.notes}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {need.aiExtracted && !need.verified && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-green-600 hover:text-green-700 hover:bg-green-50"
                        onClick={() => verifyMutation.mutate({ id: need.id, verified: true })}
                        disabled={verifyMutation.isPending}
                        data-testid={`button-verify-${need.id}`}
                      >
                        <CheckCircle className="h-4 w-4" />
                      </Button>
                    )}
                    {need.verified && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                        onClick={() => verifyMutation.mutate({ id: need.id, verified: false })}
                        disabled={verifyMutation.isPending}
                        data-testid={`button-unverify-${need.id}`}
                      >
                        <XCircle className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => deleteMutation.mutate(need.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-${need.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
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

function AddPositionNeedForm({ onSuccess }: { onSuccess: () => void }) {
  const [formData, setFormData] = useState({
    schoolName: "",
    division: "",
    conference: "",
    state: "",
    position: "",
    needLevel: "high",
    spotsAvailable: 1,
    minGpa: "",
    scholarshipAvailable: false,
    reason: "",
    notes: "",
    source: "manual",
  });
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch("/api/admin/position-needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Position need created!" });
      onSuccess();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.schoolName || !formData.position) {
      toast({ title: "Error", description: "School and position are required", variant: "destructive" });
      return;
    }
    createMutation.mutate(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="schoolName">School Name *</Label>
          <Input
            id="schoolName"
            value={formData.schoolName}
            onChange={(e) => setFormData({ ...formData, schoolName: e.target.value })}
            placeholder="e.g., Texas Tech"
            data-testid="input-school-name"
          />
        </div>
        <div>
          <Label htmlFor="position">Position *</Label>
          <Select value={formData.position} onValueChange={(v) => setFormData({ ...formData, position: v })}>
            <SelectTrigger data-testid="select-position">
              <SelectValue placeholder="Select position" />
            </SelectTrigger>
            <SelectContent>
              {POSITIONS.map((pos) => (
                <SelectItem key={pos} value={pos}>{pos}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="division">Division</Label>
          <Select value={formData.division} onValueChange={(v) => setFormData({ ...formData, division: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select division" />
            </SelectTrigger>
            <SelectContent>
              {DIVISIONS.map((div) => (
                <SelectItem key={div} value={div}>{div}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="conference">Conference</Label>
          <Input
            id="conference"
            value={formData.conference}
            onChange={(e) => setFormData({ ...formData, conference: e.target.value })}
            placeholder="e.g., Big 12"
          />
        </div>
        <div>
          <Label htmlFor="state">State</Label>
          <Input
            id="state"
            value={formData.state}
            onChange={(e) => setFormData({ ...formData, state: e.target.value })}
            placeholder="e.g., TX"
          />
        </div>
        <div>
          <Label htmlFor="needLevel">Need Level</Label>
          <Select value={formData.needLevel} onValueChange={(v) => setFormData({ ...formData, needLevel: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NEED_LEVELS.map((level) => (
                <SelectItem key={level.value} value={level.value}>{level.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="spotsAvailable">Spots Available</Label>
          <Input
            id="spotsAvailable"
            type="number"
            min={1}
            value={formData.spotsAvailable}
            onChange={(e) => setFormData({ ...formData, spotsAvailable: parseInt(e.target.value) || 1 })}
          />
        </div>
        <div>
          <Label htmlFor="minGpa">Minimum GPA</Label>
          <Input
            id="minGpa"
            value={formData.minGpa}
            onChange={(e) => setFormData({ ...formData, minGpa: e.target.value })}
            placeholder="e.g., 2.5"
          />
        </div>
        <div>
          <Label htmlFor="reason">Reason</Label>
          <Select value={formData.reason} onValueChange={(v) => setFormData({ ...formData, reason: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select reason" />
            </SelectTrigger>
            <SelectContent>
              {REASONS.map((reason) => (
                <SelectItem key={reason.value} value={reason.value}>{reason.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 pt-6">
          <Switch
            id="scholarshipAvailable"
            checked={formData.scholarshipAvailable}
            onCheckedChange={(checked) => setFormData({ ...formData, scholarshipAvailable: checked })}
          />
          <Label htmlFor="scholarshipAvailable">Scholarship Available</Label>
        </div>
      </div>
      <div>
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          placeholder="Additional details about this position need..."
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={createMutation.isPending} className="bg-[#D4A843] hover:bg-[#b58d33] text-white" data-testid="button-submit-need">
          {createMutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Check className="h-4 w-4 mr-2" />
          )}
          Add Position Need
        </Button>
      </div>
    </form>
  );
}
