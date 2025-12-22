import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { 
  LayoutDashboard,
  UserCog,
  RefreshCw,
  Newspaper,
  MessageSquare,
  AlertTriangle,
  Settings,
  LogOut,
  Loader2,
  Sparkles,
  Database,
  Check,
  X
} from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";

const SIDEBAR_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/admin/dashboard" },
  { label: "Users", icon: UserCog, href: "/admin/users" },
  { label: "Coach Sync", icon: RefreshCw, href: "/admin/sync", active: true },
  { label: "Portal News", icon: Newspaper, href: "/admin" },
  { label: "Messages", icon: MessageSquare, href: "/admin" },
  { label: "Alerts", icon: AlertTriangle, href: "/admin" },
  { label: "Settings", icon: Settings, href: "/admin" },
];

type ParsedCoach = {
  first_name: string | null;
  last_name: string | null;
  email: string;
  phone: string | null;
  school_name: string | null;
  position_title: string | null;
  division_level: string | null;
  state: string | null;
  social_media: string | null;
  status: "new" | "updated" | "unchanged";
};

type SyncLog = {
  id: string;
  syncedBy: string | null;
  addedCount: number | null;
  updatedCount: number | null;
  unchangedCount: number | null;
  source: string | null;
  syncedAt: string | null;
};

function formatDate(dateStr: string | null) {
  if (!dateStr) return "N/A";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminSync() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [inputText, setInputText] = useState("");
  const [parsedCoaches, setParsedCoaches] = useState<ParsedCoach[]>([]);
  const [isCleaningUp, setIsCleaningUp] = useState(false);

  const cleanupDatabase = async () => {
    setIsCleaningUp(true);
    try {
      const res = await fetch('/api/admin/cleanup-school-names', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      
      if (data.success) {
        toast({
          title: 'Database Cleaned',
          description: `Fixed ${data.schoolsFixed} schools and ${data.coachesFixed} coaches`,
        });
        queryClient.invalidateQueries({ queryKey: ['/api/coaches'] });
      } else {
        toast({ title: 'Cleanup failed', description: data.error, variant: 'destructive' });
      }
    } catch (error) {
      toast({ title: 'Cleanup failed', variant: 'destructive' });
    }
    setIsCleaningUp(false);
  };
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
    },
  });

  const { data: syncLogs = [], isLoading: logsLoading } = useQuery<SyncLog[]>({
    queryKey: ["/api/admin/sync-logs"],
    queryFn: async () => {
      const res = await fetch("/api/admin/sync-logs", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch sync logs");
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
  });

  const parseMutation = useMutation({
    mutationFn: async (text: string) => {
      const res = await fetch("/api/admin/parse-coaches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to parse");
      }
      return res.json();
    },
    onSuccess: (data) => {
      setParsedCoaches(data.coaches || []);
      toast({ title: `Parsed ${data.coaches?.length || 0} coaches` });
    },
    onError: (error: any) => {
      toast({ title: error.message || "Failed to parse coaches", variant: "destructive" });
    },
  });

  const syncMutation = useMutation({
    mutationFn: async (coaches: ParsedCoach[]) => {
      const res = await fetch("/api/admin/sync-coaches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ coaches }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to sync");
      }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/sync-logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({ 
        title: "Sync Complete",
        description: `Added: ${data.added}, Updated: ${data.updated}, Unchanged: ${data.unchanged}`,
      });
      setParsedCoaches([]);
      setInputText("");
    },
    onError: (error: any) => {
      toast({ title: error.message || "Failed to sync coaches", variant: "destructive" });
    },
  });

  useEffect(() => {
    if (!authLoading && !authStatus?.isAdmin) {
      setLocation("/admin/login");
    }
  }, [authStatus, authLoading, setLocation]);

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
    setLocation("/admin/login");
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#D4A843]" />
      </div>
    );
  }

  if (!authStatus?.isAdmin) {
    return null;
  }

  const newCount = parsedCoaches.filter(c => c.status === "new").length;
  const updatedCount = parsedCoaches.filter(c => c.status === "updated").length;
  const unchangedCount = parsedCoaches.filter(c => c.status === "unchanged").length;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className="w-64 bg-white border-r border-gray-200 min-h-screen">
        <div className="p-6 border-b border-gray-200">
          <div className="font-heading text-xl font-bold tracking-wider flex items-center gap-2">
            <span className="text-gray-900">CFB</span>
            <span className="text-[#D4A843]">ADMIN</span>
          </div>
        </div>
        
        <nav className="p-4 space-y-1">
          {SIDEBAR_ITEMS.map((item) => (
            <Link key={item.label} href={item.href}>
              <div className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                item.active 
                  ? "bg-[#D4A843]/10 text-[#D4A843]" 
                  : "text-gray-600 hover:bg-gray-100"
              }`}>
                <item.icon className={`h-5 w-5 ${item.active ? "text-[#D4A843]" : "text-gray-400"}`} />
                {item.label}
              </div>
            </Link>
          ))}
        </nav>

        <div className="absolute bottom-0 w-64 p-4 border-t border-gray-200">
          <Button 
            variant="ghost" 
            className="w-full justify-start text-gray-600 hover:text-red-600"
            onClick={handleLogout}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Logout
          </Button>
        </div>
      </aside>

      <main className="flex-1 p-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Coach Sync</h1>
            <p className="text-gray-600 mt-1">Parse and import coach data from Football Green Book</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Paste Coach Data from Football Green Book</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  placeholder="Paste coach data here (names, emails, schools, positions, etc.)..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="min-h-[300px] font-mono text-sm"
                  data-testid="input-coach-data"
                />
                <Button
                  onClick={() => parseMutation.mutate(inputText)}
                  disabled={!inputText.trim() || parseMutation.isPending}
                  className="w-full bg-[#D4A843] hover:bg-[#B8912F]"
                  data-testid="button-parse"
                >
                  {parseMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-2" />
                  )}
                  Parse with AI
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Sync History</span>
                  <Badge variant="secondary">{syncLogs.length} records</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {logsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                  </div>
                ) : syncLogs.length === 0 ? (
                  <p className="text-sm text-gray-400 italic text-center py-8">No sync history yet</p>
                ) : (
                  <div className="space-y-3 max-h-[300px] overflow-y-auto">
                    {syncLogs.map((log) => (
                      <div key={log.id} className="p-3 bg-gray-50 rounded-lg text-sm" data-testid={`sync-log-${log.id}`}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-gray-700">{formatDate(log.syncedAt)}</span>
                          <Badge variant="outline" className="text-xs">{log.source}</Badge>
                        </div>
                        <div className="flex gap-3 text-xs">
                          <span className="text-green-600">+{log.addedCount} added</span>
                          <span className="text-yellow-600">~{log.updatedCount} updated</span>
                          <span className="text-gray-500">={log.unchangedCount} unchanged</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {parsedCoaches.length > 0 && (
            <Card className="bg-white shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Preview ({parsedCoaches.length} coaches)</span>
                  <div className="flex gap-2">
                    <Badge className="bg-green-100 text-green-700">{newCount} New</Badge>
                    <Badge className="bg-yellow-100 text-yellow-700">{updatedCount} Updated</Badge>
                    <Badge className="bg-gray-100 text-gray-600">{unchangedCount} Unchanged</Badge>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto max-h-[400px]">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white">
                      <tr className="text-left text-gray-500 border-b">
                        <th className="pb-3 font-medium">Status</th>
                        <th className="pb-3 font-medium">Name</th>
                        <th className="pb-3 font-medium">Email</th>
                        <th className="pb-3 font-medium">School</th>
                        <th className="pb-3 font-medium">Position</th>
                        <th className="pb-3 font-medium">Division</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {parsedCoaches.map((coach, idx) => (
                        <tr 
                          key={idx} 
                          className={`${
                            coach.status === "new" ? "bg-green-50" : 
                            coach.status === "updated" ? "bg-yellow-50" : 
                            "bg-gray-50"
                          }`}
                          data-testid={`preview-row-${idx}`}
                        >
                          <td className="py-3">
                            {coach.status === "new" && <Badge className="bg-green-500 text-white">New</Badge>}
                            {coach.status === "updated" && <Badge className="bg-yellow-500 text-white">Updated</Badge>}
                            {coach.status === "unchanged" && <Badge variant="secondary">Unchanged</Badge>}
                          </td>
                          <td className="py-3 font-medium">{coach.first_name} {coach.last_name}</td>
                          <td className="py-3">{coach.email || "—"}</td>
                          <td className="py-3">{coach.school_name || "—"}</td>
                          <td className="py-3">{coach.position_title || "—"}</td>
                          <td className="py-3">{coach.division_level || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex gap-3">
                  <Button
                    onClick={() => syncMutation.mutate(parsedCoaches)}
                    disabled={syncMutation.isPending}
                    className="bg-[#D4A843] hover:bg-[#B8912F]"
                    data-testid="button-sync"
                  >
                    {syncMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Database className="h-4 w-4 mr-2" />
                    )}
                    Sync to Database
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setParsedCoaches([])}
                    data-testid="button-clear"
                  >
                    <X className="h-4 w-4 mr-2" />
                    Clear
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Database Maintenance Card */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-gray-500" />
                Database Maintenance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Cleanup School Names</p>
                  <p className="text-xs text-muted-foreground">
                    Fix any polluted school names in the database (removes "Nickname", "Level Of Play", etc.)
                  </p>
                </div>
                <Button 
                  onClick={cleanupDatabase} 
                  disabled={isCleaningUp}
                  variant="outline"
                  data-testid="btn-cleanup-database"
                >
                  {isCleaningUp ? (
                    <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Cleaning...</>
                  ) : (
                    <><RefreshCw className="h-4 w-4 mr-2" /> Cleanup School Names</>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}
