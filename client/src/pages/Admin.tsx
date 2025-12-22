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
  Brain
} from "lucide-react";
import CoachMovementManager from "@/components/admin/CoachMovementManager";
import IntelDashboard from "@/components/admin/IntelDashboard";
import CoachImporter from "@/components/admin/CoachImporter";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import { Label } from "@/components/ui/label";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";

export default function Admin() {
  const [, setLocation] = useLocation();
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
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
          <Loader2 className="h-8 w-8 animate-spin text-[#D4A843]" />
        </div>
      </Layout>
    );
  }

  if (!authStatus?.isAdmin) {
    return null;
  }
  const [isScanning, setIsScanning] = useState(false);
  const [foundLeads, setFoundLeads] = useState<any[]>([]);
  const [syncUrl, setSyncUrl] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<any>(null);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadMutation.mutate(file);
    }
  };

  const startScan = () => {
    setIsScanning(true);
    // Simulate AI Scan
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
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-heading font-bold text-[#1a1a1a]">Admin Workstation</h1>
            <p className="text-muted-foreground">Manage data integrity and run AI automation agents.</p>
          </div>
          <Button 
            variant="outline" 
            onClick={handleLogout}
            className="border-gray-300 text-gray-600 hover:bg-gray-100"
            data-testid="button-admin-logout"
          >
            <LogOut className="mr-2 h-4 w-4" /> Sign Out
          </Button>
        </div>

        <Tabs defaultValue="sync" className="w-full">
          <TabsList className="grid w-full grid-cols-6 h-12 bg-gray-100 p-1">
            <TabsTrigger value="sync" className="data-[state=active]:bg-white data-[state=active]:text-[#D4A843] data-[state=active]:shadow-sm text-xs">
              <RefreshCw className="mr-1 h-4 w-4" /> Sync
            </TabsTrigger>
            <TabsTrigger value="intel" className="data-[state=active]:bg-white data-[state=active]:text-[#D4A843] data-[state=active]:shadow-sm text-xs">
              <Brain className="mr-1 h-4 w-4" /> Intel
            </TabsTrigger>
            <TabsTrigger value="movements" className="data-[state=active]:bg-white data-[state=active]:text-[#D4A843] data-[state=active]:shadow-sm text-xs">
              <ArrowRightLeft className="mr-1 h-4 w-4" /> Coaches
            </TabsTrigger>
            <TabsTrigger value="import" className="data-[state=active]:bg-white data-[state=active]:text-[#D4A843] data-[state=active]:shadow-sm text-xs">
              <Upload className="mr-1 h-4 w-4" /> Import
            </TabsTrigger>
            <TabsTrigger value="upload" className="data-[state=active]:bg-white data-[state=active]:text-[#D4A843] data-[state=active]:shadow-sm text-xs">
              <Database className="mr-1 h-4 w-4" /> Data
            </TabsTrigger>
            <TabsTrigger value="ai" className="data-[state=active]:bg-white data-[state=active]:text-[#D4A843] data-[state=active]:shadow-sm text-xs">
              <Bot className="mr-1 h-4 w-4" /> AI Agent
            </TabsTrigger>
          </TabsList>

          <TabsContent value="sync" className="mt-6 space-y-6">
            <Card className="border-gray-200 shadow-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                   <Globe className="h-5 w-5 text-[#D4A843]" />
                   Green Book Data Sync
                </CardTitle>
                <CardDescription>
                  Automatically scrape and update roster data from The Football Green Book.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Sync Single School</Label>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Paste Green Book URL (e.g., https://directory.footballgreenbook.com/profile/...)" 
                      value={syncUrl}
                      onChange={(e) => setSyncUrl(e.target.value)}
                      className="flex-1"
                    />
                    <Button onClick={startSync} disabled={isSyncing} className="bg-[#D4A843] text-white hover:bg-[#b58d33]">
                      {isSyncing ? <Loader2 className="animate-spin h-4 w-4" /> : "Sync School"}
                    </Button>
                  </div>
                </div>

                <div className="border-t border-gray-100 pt-6">
                   <div className="flex items-center justify-between">
                     <div>
                       <h4 className="font-bold text-[#1a1a1a]">Global Sync</h4>
                       <p className="text-sm text-muted-foreground">Sync all active schools in database (Background Job)</p>
                     </div>
                     <Button variant="outline" className="border-[#D4A843] text-[#D4A843] hover:bg-[#D4A843] hover:text-white">
                       Sync All Schools
                     </Button>
                   </div>
                </div>

                {syncStatus && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`rounded-lg p-4 ${
                      syncStatus.error 
                        ? "bg-red-50 border border-red-200" 
                        : "bg-green-50 border border-green-200"
                    }`}
                  >
                    <div className={`flex items-center gap-2 font-bold mb-2 ${
                      syncStatus.error ? "text-red-700" : "text-green-700"
                    }`}>
                      {syncStatus.error ? <X className="h-5 w-5" /> : <Check className="h-5 w-5" />} 
                      {syncStatus.message}
                    </div>
                    {syncStatus.details && (
                      <ul className={`list-disc list-inside text-sm space-y-1 ${
                        syncStatus.error ? "text-red-800" : "text-green-800"
                      }`}>
                        {syncStatus.details.map((detail: string, i: number) => (
                          <li key={i}>{detail}</li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                )}
              </CardContent>
            </Card>

            <div className="grid md:grid-cols-3 gap-4">
               <SyncStat label="Last Sync" value="2 hours ago" />
               <SyncStat label="Changes Detected" value="12" />
               <SyncStat label="Active Scrapers" value="Idle" />
            </div>
          </TabsContent>

          <TabsContent value="intel" className="mt-6">
            <IntelDashboard />
          </TabsContent>

          <TabsContent value="movements" className="mt-6">
            <CoachMovementManager />
          </TabsContent>

          <TabsContent value="import" className="mt-6">
            <CoachImporter />
          </TabsContent>

          <TabsContent value="upload" className="mt-6 space-y-6">
            <Card className="border-dashed border-2 border-gray-200 shadow-none bg-gray-50/50">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <div className="h-20 w-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-6 border border-gray-100">
                  {uploadMutation.isPending ? (
                    <Loader2 className="h-10 w-10 text-[#D4A843] animate-spin" />
                  ) : (
                    <Upload className="h-10 w-10 text-gray-400" />
                  )}
                </div>
                <h3 className="text-xl font-bold text-[#1a1a1a]">Smart Bulk Upload</h3>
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
                  className="bg-[#D4A843] text-white hover:bg-[#b58d33]"
                  data-testid="button-select-files"
                >
                  <FileSpreadsheet className="mr-2 h-4 w-4" /> 
                  {uploadMutation.isPending ? "Uploading..." : "Select Files"}
                </Button>
              </CardContent>
            </Card>

            {uploadResult && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-4 rounded-lg border ${
                  uploadResult.error 
                    ? "bg-red-50 border-red-200" 
                    : "bg-green-50 border-green-200"
                }`}
              >
                {uploadResult.error ? (
                  <div className="flex items-center gap-2 text-red-700">
                    <X className="h-5 w-5" /> {uploadResult.error}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-green-700 font-bold">
                      <Check className="h-5 w-5" /> {uploadResult.message}
                    </div>
                    <div className="text-sm text-green-800 space-y-1">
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

            <Card className="border-gray-200">
              <CardHeader>
                <CardTitle className="text-lg">Expected File Format</CardTitle>
                <CardDescription>Your CSV or Excel file should have these columns:</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div className="bg-gray-50 p-2 rounded"><strong>Name</strong> (required)</div>
                  <div className="bg-gray-50 p-2 rounded"><strong>School</strong> (required)</div>
                  <div className="bg-gray-50 p-2 rounded">Position</div>
                  <div className="bg-gray-50 p-2 rounded">Division</div>
                  <div className="bg-gray-50 p-2 rounded">Conference</div>
                  <div className="bg-gray-50 p-2 rounded">Email</div>
                  <div className="bg-gray-50 p-2 rounded">Phone</div>
                  <div className="bg-gray-50 p-2 rounded">Twitter</div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ai" className="mt-6 space-y-6">
            <div className="flex items-center justify-between bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
              <div>
                <h3 className="text-lg font-bold flex items-center gap-2 text-[#1a1a1a]">
                  <Sparkles className="h-5 w-5 text-[#D4A843]" /> 
                  Automated Contact Discovery
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Agent scans missing fields and queries university directories.
                </p>
              </div>
              <Button 
                onClick={startScan} 
                disabled={isScanning || foundLeads.length > 0}
                className="bg-[#D4A843] text-white hover:bg-[#b58d33]"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Scanning...
                  </>
                ) : (
                  "Run Research Agent"
                )}
              </Button>
            </div>

            <AnimatePresence>
              {foundLeads.length > 0 && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between px-2">
                    <h4 className="font-bold text-muted-foreground uppercase text-xs tracking-wider">Suggested Updates ({foundLeads.length})</h4>
                    <Button variant="ghost" size="sm" onClick={() => setFoundLeads([])} className="text-xs">Clear All</Button>
                  </div>
                  
                  {foundLeads.map((lead, i) => (
                    <motion.div 
                      key={i}
                      initial={{ x: -20, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: i * 0.1 }}
                    >
                      <Card className="overflow-hidden border-gray-200">
                        <div className="flex items-center p-4 gap-4">
                          <div className="h-10 w-10 rounded-full bg-gray-100 flex items-center justify-center font-bold text-gray-500">
                            {lead.name.charAt(0)}
                          </div>
                          <div className="flex-1">
                            <h4 className="font-bold text-[#1a1a1a]">{lead.name}</h4>
                            <p className="text-xs text-muted-foreground">{lead.school}</p>
                          </div>
                          
                          <div className="flex items-center gap-4 bg-gray-50 px-4 py-2 rounded-md">
                            <span className="text-sm font-mono text-gray-700">{lead.email}</span>
                            <Badge variant="outline" className="text-xs bg-white border-gray-200 text-[#D4A843]">
                              {lead.confidence} Confidence
                            </Badge>
                          </div>

                          <div className="flex items-center gap-2 ml-4">
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700">
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:bg-destructive/10">
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}

function SyncStat({ label, value }: { label: string, value: string }) {
  return (
    <Card className="shadow-sm border-gray-200">
      <CardContent className="p-4 flex items-center gap-4">
        <div className="h-10 w-10 bg-[#D4A843]/10 rounded-lg flex items-center justify-center">
          <Activity className="h-5 w-5 text-[#D4A843]" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-medium uppercase">{label}</p>
          <p className="text-lg font-bold text-[#1a1a1a]">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}
