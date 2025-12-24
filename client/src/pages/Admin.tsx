import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { 
  Upload, 
  FileSpreadsheet, 
  Bot, 
  Sparkles, 
  Check, 
  X,
  Loader2,
  Database,
  RefreshCw,
  Globe,
  Activity,
  LogOut,
  ArrowRightLeft,
  Brain,
  Book,
  Shield,
  Zap,
  Terminal,
  Settings,
  Server,
  Target
} from "lucide-react";
import CoachMovementManager from "@/components/admin/CoachMovementManager";
import IntelDashboard from "@/components/admin/IntelDashboard";
import CoachImporter from "@/components/admin/CoachImporter";
import ResearchAgentDashboard from "@/components/admin/ResearchAgentDashboard";
import KnowledgeBaseAdmin from "@/components/admin/KnowledgeBaseAdmin";
import GMDiscoveryDashboard from "@/components/GMDiscoveryDashboard";
import PositionNeedsAdmin from "@/components/admin/PositionNeedsAdmin";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import { Label } from "@/components/ui/label";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { HudStatCard } from "@/components/ncaa";

export default function Admin() {
  const [, setLocation] = useLocation();
  const [isScanning, setIsScanning] = useState(false);
  const [foundLeads, setFoundLeads] = useState<any[]>([]);
  const [syncUrl, setSyncUrl] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<any>(null);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
    },
  });

  const { data: statsData } = useQuery({
    queryKey: ["/api/stats"],
    queryFn: async () => {
      const res = await fetch("/api/stats");
      return res.json();
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
        credentials: 'include'
      });
      if (!res.ok) throw new Error("Upload failed");
      return res.json();
    },
    onSuccess: (data) => {
      setUploadResult(data);
      queryClient.invalidateQueries({ queryKey: ["/api/coaches"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
    },
    onError: (error) => {
      setUploadResult({ error: error.message });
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
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <Terminal className="h-12 w-12 animate-pulse text-primary mx-auto mb-4" />
            <p className="text-muted-foreground">Initializing Command Center...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (!authStatus?.isAdmin) {
    return null;
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadMutation.mutate(file);
    }
  };

  const startScan = () => {
    setIsScanning(true);
    setTimeout(() => {
      setFoundLeads([
        { name: "Lincoln Riley", school: "USC", email: "lriley@usc.edu", confidence: "High" },
        { name: "Brian Kelly", school: "LSU", email: "bkelly@lsu.edu", confidence: "Medium" },
        { name: "Kirby Smart", school: "Georgia", email: "ksmart@uga.edu", confidence: "High" },
      ]);
      setIsScanning(false);
    }, 2500);
  };

  const startSync = async () => {
    if (!syncUrl) {
      setSyncStatus({ error: true, message: "Please enter a Green Book URL" });
      return;
    }
    
    setIsSyncing(true);
    setSyncStatus(null);
    
    try {
      const response = await fetch('/api/greenbook/sync-school', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: syncUrl }),
        credentials: 'include'
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        setSyncStatus({ error: true, message: data.error || "Sync failed" });
      } else {
        setSyncStatus({
          message: `Sync Complete for ${data.school}`,
          changes: data.added + data.updated,
          details: [
            `Found ${data.coachesFound} coaches`,
            `Added: ${data.added} new coaches`,
            `Updated: ${data.updated} existing coaches`,
            ...(data.details?.slice(0, 5) || [])
          ]
        });
        queryClient.invalidateQueries({ queryKey: ["/api/coaches"] });
        queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
        setSyncUrl("");
      }
    } catch (error) {
      setSyncStatus({ error: true, message: "Failed to connect to sync service" });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <Layout>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="space-y-6"
      >
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center glow-purple">
              <Shield className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-3xl md:text-4xl font-heading font-bold tracking-wider text-foreground">
                ADMIN OPS CENTER
              </h1>
              <p className="text-sm text-muted-foreground">System Control & AI Automation</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge className="bg-green-500/20 text-green-400 border-0 font-medium">
              <div className="w-2 h-2 rounded-full bg-green-400 mr-2 animate-pulse" />
              Systems Online
            </Badge>
            <Button 
              variant="outline" 
              onClick={handleLogout}
              className="border-border hover:border-destructive/50 hover:text-destructive"
              data-testid="button-admin-logout"
            >
              <LogOut className="mr-2 h-4 w-4" /> Sign Out
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <HudStatCard
            icon={Database}
            value={statsData?.totalCoaches || 0}
            label="Total Coaches"
            sublabel="In Database"
            color="green"
          />
          <HudStatCard
            icon={Server}
            value={statsData?.totalSchools || 0}
            label="Schools"
            sublabel="Active Programs"
            color="gold"
          />
          <HudStatCard
            icon={Brain}
            value="Active"
            label="AI Systems"
            sublabel="All Agents Ready"
            color="purple"
          />
          <HudStatCard
            icon={Activity}
            value="99.9%"
            label="Uptime"
            sublabel="Last 30 Days"
            color="blue"
          />
        </div>

        <Tabs defaultValue="sync" className="w-full">
          <TabsList className="grid w-full grid-cols-9 h-12 bg-secondary/50 p-1 border border-border rounded-xl">
            <TabsTrigger 
              value="sync" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <RefreshCw className="mr-1 h-4 w-4" /> Sync
            </TabsTrigger>
            <TabsTrigger 
              value="intel" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Brain className="mr-1 h-4 w-4" /> Intel
            </TabsTrigger>
            <TabsTrigger 
              value="gm" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Sparkles className="mr-1 h-4 w-4" /> GMs
            </TabsTrigger>
            <TabsTrigger 
              value="needs" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Target className="mr-1 h-4 w-4" /> Needs
            </TabsTrigger>
            <TabsTrigger 
              value="movements" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <ArrowRightLeft className="mr-1 h-4 w-4" /> Coaches
            </TabsTrigger>
            <TabsTrigger 
              value="import" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Upload className="mr-1 h-4 w-4" /> Import
            </TabsTrigger>
            <TabsTrigger 
              value="upload" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Database className="mr-1 h-4 w-4" /> Data
            </TabsTrigger>
            <TabsTrigger 
              value="knowledge" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Book className="mr-1 h-4 w-4" /> Knowledge
            </TabsTrigger>
            <TabsTrigger 
              value="ai" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Bot className="mr-1 h-4 w-4" /> AI Agent
            </TabsTrigger>
          </TabsList>

          <TabsContent value="sync" className="mt-6 space-y-6">
            <div className="game-card">
              <div className="game-card-header">
                <div className="flex items-center gap-2">
                  <Globe className="h-5 w-5 text-primary" />
                  <h3 className="text-xl font-heading font-bold">Green Book Data Sync</h3>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  Automatically scrape and update roster data from The Football Green Book.
                </p>
              </div>
              <div className="game-card-body space-y-6">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Sync Single School</Label>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Paste Green Book URL (e.g., https://directory.footballgreenbook.com/profile/...)" 
                      value={syncUrl}
                      onChange={(e) => setSyncUrl(e.target.value)}
                      className="flex-1 bg-secondary border-border"
                    />
                    <Button 
                      onClick={startSync} 
                      disabled={isSyncing} 
                      className="bg-primary hover:bg-primary/90"
                    >
                      {isSyncing ? <Loader2 className="animate-spin h-4 w-4" /> : <><Zap className="h-4 w-4 mr-2" /> Sync</>}
                    </Button>
                  </div>
                </div>

                <div className="border-t border-border pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-foreground">Global Sync</h4>
                      <p className="text-sm text-muted-foreground">Sync all active schools in database (Background Job)</p>
                    </div>
                    <Button 
                      variant="outline" 
                      className="border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                    >
                      <RefreshCw className="h-4 w-4 mr-2" /> Sync All Schools
                    </Button>
                  </div>
                </div>

                {syncStatus && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`rounded-lg p-4 ${
                      syncStatus.error 
                        ? "bg-destructive/20 border border-destructive/30" 
                        : "bg-primary/20 border border-primary/30"
                    }`}
                  >
                    <div className={`flex items-center gap-2 font-bold mb-2 ${
                      syncStatus.error ? "text-destructive" : "text-primary"
                    }`}>
                      {syncStatus.error ? <X className="h-5 w-5" /> : <Check className="h-5 w-5" />} 
                      {syncStatus.message}
                    </div>
                    {syncStatus.details && (
                      <ul className={`list-disc list-inside text-sm space-y-1 ${
                        syncStatus.error ? "text-destructive/80" : "text-primary/80"
                      }`}>
                        {syncStatus.details.map((detail: string, i: number) => (
                          <li key={i}>{detail}</li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                )}
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <SyncStat label="Last Sync" value="2 hours ago" icon={Activity} />
              <SyncStat label="Changes Detected" value="12" icon={RefreshCw} />
              <SyncStat label="Active Scrapers" value="Idle" icon={Terminal} />
            </div>
          </TabsContent>

          <TabsContent value="intel" className="mt-6">
            <IntelDashboard />
          </TabsContent>

          <TabsContent value="gm" className="mt-6">
            <GMDiscoveryDashboard />
          </TabsContent>

          <TabsContent value="needs" className="mt-6">
            <PositionNeedsAdmin />
          </TabsContent>

          <TabsContent value="movements" className="mt-6">
            <CoachMovementManager />
          </TabsContent>

          <TabsContent value="import" className="mt-6">
            <CoachImporter />
          </TabsContent>

          <TabsContent value="upload" className="mt-6 space-y-6">
            <div className="game-card border-dashed border-2">
              <div className="game-card-body flex flex-col items-center justify-center py-16 text-center">
                <div className="h-20 w-20 bg-secondary rounded-full flex items-center justify-center mb-6 border border-border">
                  {uploadMutation.isPending ? (
                    <Loader2 className="h-10 w-10 text-primary animate-spin" />
                  ) : (
                    <Upload className="h-10 w-10 text-muted-foreground" />
                  )}
                </div>
                <h3 className="text-2xl font-heading font-bold text-foreground">Smart Bulk Upload</h3>
                <p className="text-muted-foreground max-w-sm mt-2 mb-8">
                  Upload Excel (.xlsx) or CSV files. The system will automatically parse and add coaches to the database.
                </p>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                  data-testid="input-file-upload"
                />
                <Button 
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadMutation.isPending}
                  className="bg-primary hover:bg-primary/90"
                  data-testid="button-select-files"
                >
                  <FileSpreadsheet className="mr-2 h-4 w-4" /> 
                  {uploadMutation.isPending ? "Uploading..." : "Select Files"}
                </Button>
              </div>
            </div>

            {uploadResult && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-4 rounded-lg border ${
                  uploadResult.error 
                    ? "bg-destructive/20 border-destructive/30" 
                    : "bg-primary/20 border-primary/30"
                }`}
              >
                {uploadResult.error ? (
                  <div className="flex items-center gap-2 text-destructive">
                    <X className="h-5 w-5" /> {uploadResult.error}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-primary font-bold">
                      <Check className="h-5 w-5" /> {uploadResult.message}
                    </div>
                    <div className="text-sm text-primary/80 space-y-1">
                      <div>Processed <span className="font-medium">{uploadResult.totalRows}</span> rows total</div>
                      <div className="flex gap-4">
                        <span><span className="font-medium">{uploadResult.added}</span> added</span>
                        <span><span className="font-medium">{uploadResult.skipped}</span> skipped</span>
                        {uploadResult.duplicates > 0 && (
                          <span><span className="font-medium">{uploadResult.duplicates}</span> duplicates</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            <div className="game-card">
              <div className="game-card-header">
                <h3 className="text-lg font-heading font-bold">Expected File Format</h3>
                <p className="text-sm text-muted-foreground mt-1">Your CSV or Excel file should have these columns:</p>
              </div>
              <div className="game-card-body">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div className="bg-secondary/50 p-3 rounded-lg border border-border"><strong className="text-primary">Name</strong> (required)</div>
                  <div className="bg-secondary/50 p-3 rounded-lg border border-border"><strong className="text-primary">School</strong> (required)</div>
                  <div className="bg-secondary/50 p-3 rounded-lg border border-border">Position</div>
                  <div className="bg-secondary/50 p-3 rounded-lg border border-border">Division</div>
                  <div className="bg-secondary/50 p-3 rounded-lg border border-border">Conference</div>
                  <div className="bg-secondary/50 p-3 rounded-lg border border-border">Email</div>
                  <div className="bg-secondary/50 p-3 rounded-lg border border-border">Phone</div>
                  <div className="bg-secondary/50 p-3 rounded-lg border border-border">Twitter</div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="knowledge" className="mt-6">
            <KnowledgeBaseAdmin />
          </TabsContent>

          <TabsContent value="ai" className="mt-6">
            <ResearchAgentDashboard />
          </TabsContent>
        </Tabs>
      </motion.div>
    </Layout>
  );
}

function SyncStat({ label, value, icon: Icon }: { label: string, value: string, icon: React.ElementType }) {
  return (
    <div className="game-card">
      <div className="game-card-body p-4 flex items-center gap-4">
        <div className="h-10 w-10 bg-primary/20 rounded-lg flex items-center justify-center">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-medium uppercase">{label}</p>
          <p className="text-lg font-heading font-bold text-foreground">{value}</p>
        </div>
      </div>
    </div>
  )
}
