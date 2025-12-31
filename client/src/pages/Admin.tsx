import { useEffect } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { 
  Bot, 
  Sparkles, 
  Database,
  Activity,
  LogOut,
  ArrowRightLeft,
  Brain,
  Shield,
  Terminal,
  Settings,
  Server,
  Target,
  ClipboardList,
  Users as UsersIcon,
  BarChart3
} from "lucide-react";
import CoachMovementManager from "@/components/admin/CoachMovementManager";
import IntelDashboard from "@/components/admin/IntelDashboard";
import ResearchAgentDashboard from "@/components/admin/ResearchAgentDashboard";
import GMDiscoveryDashboard from "@/components/GMDiscoveryDashboard";
import { CoachMovementsAdmin } from "@/components/admin/CoachMovementsAdmin";
import AdminDuplicates from "@/pages/AdminDuplicates";
import AdminBoard from "@/components/admin/AdminBoard";
import MovementAlertsAdmin from "@/components/admin/MovementAlertsAdmin";
import AdminLeads from "@/pages/AdminLeads";
import DepthChartsAdminTab from "@/components/admin/DepthChartsAdminTab";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import { Label } from "@/components/ui/label";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { HudStatCard } from "@/components/ncaa";

export default function Admin() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  const { data: authStatus, isLoading: authLoading, error: authError } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      console.log("[Admin] Checking auth status...");
      const res = await fetch("/api/admin/check", { credentials: "include" });
      const data = await res.json();
      console.log("[Admin] Auth status response:", data);
      return data;
    },
    retry: false,
    staleTime: 0,
  });

  const { data: statsData } = useQuery({
    queryKey: ["/api/stats"],
    queryFn: async () => {
      const res = await fetch("/api/stats");
      return res.json();
    },
  });

  const { data: movementAlertsCount } = useQuery({
    queryKey: ["/api/admin/movement-alerts/count"],
    queryFn: async () => {
      const res = await fetch("/api/admin/movement-alerts/count");
      if (!res.ok) return { count: 0 };
      return res.json();
    },
    refetchInterval: 60000,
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

  console.log("[Admin] authLoading:", authLoading, "authStatus:", authStatus, "authError:", authError);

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

          <div className="flex items-center gap-2 flex-wrap">
            <Badge className="bg-green-500/20 text-green-400 border-0 font-medium">
              <div className="w-2 h-2 rounded-full bg-green-400 mr-2 animate-pulse" />
              Systems Online
            </Badge>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setLocation("/admin/dashboard")}
              className="border-blue-500 text-blue-500 hover:bg-blue-500 hover:text-white"
              data-testid="button-command-center"
            >
              <Activity className="mr-1 h-4 w-4" /> Dashboard
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setLocation("/admin/users")}
              className="border-purple-500 text-purple-500 hover:bg-purple-500 hover:text-white"
              data-testid="button-users"
            >
              <UsersIcon className="mr-1 h-4 w-4" /> Users
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setLocation("/admin/leads")}
              className="border-amber-500 text-amber-500 hover:bg-amber-500 hover:text-white"
              data-testid="button-leads"
            >
              <Target className="mr-1 h-4 w-4" /> Leads
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setLocation("/admin/depth-charts")}
              className="border-[#2D6A4F] text-[#2D6A4F] hover:bg-[#2D6A4F] hover:text-white"
              data-testid="button-depth-charts"
            >
              <Database className="mr-1 h-4 w-4" /> Depth Charts
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setLocation("/admin/settings")}
              className="border-gray-500 text-gray-500 hover:bg-gray-500 hover:text-white"
              data-testid="button-settings"
            >
              <Settings className="mr-1 h-4 w-4" /> Settings
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleLogout}
              className="border-border hover:border-destructive/50 hover:text-destructive"
              data-testid="button-admin-logout"
            >
              <LogOut className="mr-1 h-4 w-4" /> Sign Out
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

        <Tabs defaultValue="intel" className="w-full">
          <TabsList className="grid w-full grid-cols-7 h-12 bg-secondary/50 p-1 border border-border rounded-xl">
            <TabsTrigger 
              value="intel" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Brain className="mr-1 h-4 w-4" /> Intel Feed
            </TabsTrigger>
            <TabsTrigger 
              value="movements" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium relative"
            >
              <ArrowRightLeft className="mr-1 h-4 w-4" /> Coaches
              {movementAlertsCount?.count > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full h-4 min-w-[16px] flex items-center justify-center px-1">
                  {movementAlertsCount.count}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger 
              value="gm" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Sparkles className="mr-1 h-4 w-4" /> GMs
            </TabsTrigger>
            <TabsTrigger 
              value="leads" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
              data-testid="tab-admin-leads"
            >
              <Target className="mr-1 h-4 w-4" /> Leads
            </TabsTrigger>
            <TabsTrigger 
              value="depth" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
              data-testid="tab-admin-depth"
            >
              <BarChart3 className="mr-1 h-4 w-4" /> Depth Charts
            </TabsTrigger>
            <TabsTrigger 
              value="ai" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
            >
              <Bot className="mr-1 h-4 w-4" /> AI Agent
            </TabsTrigger>
            <TabsTrigger 
              value="board" 
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg text-xs font-medium"
              data-testid="tab-admin-board"
            >
              <ClipboardList className="mr-1 h-4 w-4" /> Board
            </TabsTrigger>
          </TabsList>

          <TabsContent value="intel" className="mt-6">
            <IntelDashboard />
          </TabsContent>

          <TabsContent value="movements" className="mt-6">
            <Tabs defaultValue="alerts" className="w-full">
              <TabsList className="grid w-full grid-cols-4 h-10 mb-4">
                <TabsTrigger value="alerts" data-testid="tab-movement-alerts" className="relative">
                  Movement Alerts
                  {movementAlertsCount?.count > 0 && (
                    <span className="ml-2 bg-red-500 text-white text-[10px] font-bold rounded-full h-4 min-w-[16px] inline-flex items-center justify-center px-1">
                      {movementAlertsCount.count}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="detection" data-testid="tab-movement-detection">
                  Auto Detection
                </TabsTrigger>
                <TabsTrigger value="manual" data-testid="tab-movement-manual">
                  Manual Tracking
                </TabsTrigger>
                <TabsTrigger value="duplicates" data-testid="tab-duplicates">
                  Duplicates
                </TabsTrigger>
              </TabsList>
              <TabsContent value="alerts">
                <MovementAlertsAdmin />
              </TabsContent>
              <TabsContent value="detection">
                <CoachMovementsAdmin />
              </TabsContent>
              <TabsContent value="manual">
                <CoachMovementManager />
              </TabsContent>
              <TabsContent value="duplicates">
                <AdminDuplicates />
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="gm" className="mt-6">
            <GMDiscoveryDashboard />
          </TabsContent>

          <TabsContent value="leads" className="mt-6">
            <AdminLeads />
          </TabsContent>

          <TabsContent value="depth" className="mt-6">
            <DepthChartsAdminTab />
          </TabsContent>

          <TabsContent value="ai" className="mt-6">
            <ResearchAgentDashboard />
          </TabsContent>

          <TabsContent value="board" className="mt-6">
            <AdminBoard />
          </TabsContent>
        </Tabs>
      </motion.div>
    </Layout>
  );
}
