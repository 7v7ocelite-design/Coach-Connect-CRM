import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { 
  Settings, 
  Mail, 
  Shield, 
  CheckCircle2, 
  XCircle,
  ArrowLeft,
  RefreshCw,
  Loader2,
  Database,
  Key,
  Bell,
  Globe,
  Send,
  Twitter,
  BarChart3,
  AlertCircle
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export default function AdminSettings() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
    },
  });

  const { data: gmailStatus, isLoading: gmailLoading, refetch: refetchGmail } = useQuery({
    queryKey: ["/api/gmail/status"],
    queryFn: async () => {
      const res = await fetch("/api/gmail/status", { credentials: "include" });
      if (!res.ok) return { connected: false, error: "Failed to check status" };
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
  });

  const { data: systemSettings } = useQuery({
    queryKey: ["/api/admin/settings"],
    queryFn: async () => {
      const res = await fetch("/api/admin/settings", { credentials: "include" });
      if (!res.ok) return { emailEnabled: true, aiAutoApprove: false };
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
  });

  const { data: systemStatus, refetch: refetchStatus } = useQuery({
    queryKey: ["/api/admin/system-status"],
    queryFn: async () => {
      const res = await fetch("/api/admin/system-status", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
    refetchInterval: 30000,
  });

  const testGmailMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/gmail/test", {
        method: "POST",
        credentials: "include"
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ title: "Gmail Connected", description: "Test email sent successfully!" });
      } else {
        toast({ title: "Gmail Error", description: data.error || "Failed to send test email", variant: "destructive" });
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to test Gmail connection", variant: "destructive" });
    }
  });

  const handleConnectGmail = () => {
    // DISABLED - Google OAuth in Testing Mode causes 403 errors
    // window.location.href = "/api/auth/google";
    alert("Gmail OAuth is temporarily disabled. Google OAuth is in testing mode and only allows whitelisted test users.");
  };

  const disconnectGmailMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/gmail/disconnect", {
        method: "POST",
        credentials: "include"
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Gmail Disconnected", description: "Gmail has been disconnected. Click Connect to re-authorize." });
      refetchGmail();
      refetchStatus();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to disconnect Gmail", variant: "destructive" });
    }
  });

  const refreshDepthMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/depth-charts/scrape", {
        method: "POST",
        credentials: "include"
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ title: "Depth Charts", description: `Refreshed ${data.count || 0} depth charts from Ourlads` });
        queryClient.invalidateQueries({ queryKey: ["/api/depth-charts"] });
      } else {
        toast({ title: "Refresh Failed", description: data.error || "Could not refresh depth charts", variant: "destructive" });
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to refresh depth charts", variant: "destructive" });
    }
  });

  useEffect(() => {
    if (!authLoading && !authStatus?.isAdmin) {
      setLocation("/admin/login");
    }
  }, [authStatus, authLoading, setLocation]);

  if (authLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  if (!authStatus?.isAdmin) {
    return null;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              onClick={() => setLocation("/admin")}
              className="p-2"
              data-testid="button-back-admin"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gray-500 to-gray-700 flex items-center justify-center">
                <Settings className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-heading font-bold">CONTROL PLANE</h1>
                <p className="text-muted-foreground">System Configuration, Integrations & Data Management</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card data-testid="card-gmail-settings">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-blue-500" />
                Gmail Integration
              </CardTitle>
              <CardDescription>
                Send emails directly through Gmail API for CRM outreach
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Connection Status</span>
                {gmailLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : gmailStatus?.connected ? (
                  <Badge className="bg-green-500/20 text-green-600 border-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Connected
                  </Badge>
                ) : (
                  <Badge className="bg-red-500/20 text-red-600 border-0">
                    <XCircle className="h-3 w-3 mr-1" />
                    Not Connected
                  </Badge>
                )}
              </div>
              
              {gmailStatus?.email && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Connected Account</span>
                  <span className="text-sm font-medium">{gmailStatus.email}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t">
                <div className="space-y-0.5">
                  <Label>Use Gmail API for Outreach</Label>
                  <p className="text-xs text-muted-foreground">
                    Send emails via API instead of mailto links
                  </p>
                </div>
                <Switch 
                  checked={gmailStatus?.connected && systemSettings?.emailEnabled}
                  disabled={!gmailStatus?.connected}
                  data-testid="switch-gmail-enabled"
                />
              </div>

              {!gmailStatus?.connected ? (
                <div className="space-y-3">
                  <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                    <p className="text-sm text-amber-700">
                      <strong>Fix "Mailto" Behavior:</strong> Click Connect Gmail to authorize the app. 
                      This will enable sending emails directly from the CRM instead of opening your mail app.
                    </p>
                  </div>
                  <Button 
                    variant="default"
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    onClick={handleConnectGmail}
                    data-testid="button-connect-gmail"
                  >
                    <Mail className="h-4 w-4 mr-2" />
                    Connect Gmail
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Button 
                      variant="default"
                      className="flex-1"
                      onClick={() => testGmailMutation.mutate()}
                      disabled={testGmailMutation.isPending}
                      data-testid="button-test-gmail"
                    >
                      {testGmailMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4 mr-2" />
                      )}
                      Test Connection
                    </Button>
                    <Button 
                      variant="outline" 
                      className="flex-1"
                      onClick={() => refetchGmail()}
                      data-testid="button-refresh-gmail"
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Refresh
                    </Button>
                  </div>
                  <Button 
                    variant="outline"
                    className="w-full text-red-600 border-red-200 hover:bg-red-50"
                    onClick={() => disconnectGmailMutation.mutate()}
                    disabled={disconnectGmailMutation.isPending}
                    data-testid="button-disconnect-gmail"
                  >
                    {disconnectGmailMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <XCircle className="h-4 w-4 mr-2" />
                    )}
                    Disconnect Gmail
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card data-testid="card-depth-charts">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-green-500" />
                Depth Charts (Ourlads)
              </CardTitle>
              <CardDescription>
                Scrape and update team depth charts from Ourlads
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Data Source</span>
                <Badge className="bg-blue-500/20 text-blue-600 border-0">
                  Ourlads.com
                </Badge>
              </div>

              <div className="text-sm text-muted-foreground">
                Click refresh to scrape the latest depth chart data from Ourlads for all FBS teams.
              </div>

              <Button 
                variant="default"
                className="w-full"
                onClick={() => refreshDepthMutation.mutate()}
                disabled={refreshDepthMutation.isPending}
                data-testid="button-refresh-depth-charts"
              >
                {refreshDepthMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Refresh Depth Charts
              </Button>

              <Button 
                variant="outline"
                className="w-full"
                onClick={() => setLocation("/admin/depth-charts")}
                data-testid="button-view-depth-charts"
              >
                <Database className="h-4 w-4 mr-2" />
                View Depth Charts
              </Button>
            </CardContent>
          </Card>

          <Card data-testid="card-system-settings">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-purple-500" />
                System Settings
              </CardTitle>
              <CardDescription>
                Configure system-wide behavior and automation
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>AI Auto-Approval</Label>
                  <p className="text-xs text-muted-foreground">
                    Automatically approve high-confidence intel
                  </p>
                </div>
                <Switch 
                  checked={systemSettings?.aiAutoApprove}
                  data-testid="switch-ai-auto-approve"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t">
                <div className="space-y-0.5">
                  <Label>Email Notifications</Label>
                  <p className="text-xs text-muted-foreground">
                    Send admin alerts for important events
                  </p>
                </div>
                <Switch 
                  checked={systemSettings?.notificationsEnabled}
                  data-testid="switch-notifications"
                />
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-api-status">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5 text-amber-500" />
                API Connections
              </CardTitle>
              <CardDescription>
                Real-time service integrations status
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">Stripe Payments</span>
                {systemStatus?.stripe ? (
                  <Badge className="bg-green-500/20 text-green-600 border-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Active
                  </Badge>
                ) : (
                  <Badge className="bg-red-500/20 text-red-600 border-0">
                    <XCircle className="h-3 w-3 mr-1" />
                    Not Configured
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Anthropic AI</span>
                {systemStatus?.anthropic ? (
                  <Badge className="bg-green-500/20 text-green-600 border-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Active
                  </Badge>
                ) : (
                  <Badge className="bg-red-500/20 text-red-600 border-0">
                    <XCircle className="h-3 w-3 mr-1" />
                    Not Configured
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Twitter/X API</span>
                {systemStatus?.twitter ? (
                  <Badge className="bg-green-500/20 text-green-600 border-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Active
                  </Badge>
                ) : (
                  <Badge className="bg-red-500/20 text-red-600 border-0">
                    <XCircle className="h-3 w-3 mr-1" />
                    Not Configured
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Google Search</span>
                {systemStatus?.googleSearch ? (
                  <Badge className="bg-green-500/20 text-green-600 border-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Active
                  </Badge>
                ) : (
                  <Badge className="bg-red-500/20 text-red-600 border-0">
                    <XCircle className="h-3 w-3 mr-1" />
                    Not Configured
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Gmail</span>
                <div className="flex items-center gap-2">
                  {!systemStatus?.gmailConfig ? (
                    <Badge className="bg-red-500/20 text-red-600 border-0">
                      <XCircle className="h-3 w-3 mr-1" />
                      Missing Secrets
                    </Badge>
                  ) : !systemStatus?.gmailConnected ? (
                    <Badge className="bg-amber-500/20 text-amber-600 border-0">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      Auth Required
                    </Badge>
                  ) : (
                    <Badge className="bg-green-500/20 text-green-600 border-0">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      {systemStatus?.gmailEmail || 'Connected'}
                    </Badge>
                  )}
                  {/* DISABLED - Google OAuth in Testing Mode
                  {systemStatus?.gmailConfig && !systemStatus?.gmailConnected && (
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => window.location.href = '/api/auth/google'}
                      data-testid="button-connect-gmail"
                    >
                      Connect
                    </Button>
                  )}
                  */}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Apify (Scraping)</span>
                {systemStatus?.apify ? (
                  <Badge className="bg-green-500/20 text-green-600 border-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Active
                  </Badge>
                ) : (
                  <Badge className="bg-red-500/20 text-red-600 border-0">
                    <XCircle className="h-3 w-3 mr-1" />
                    Not Configured
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Supabase</span>
                {systemStatus?.supabase ? (
                  <Badge className="bg-green-500/20 text-green-600 border-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Active
                  </Badge>
                ) : (
                  <Badge className="bg-red-500/20 text-red-600 border-0">
                    <XCircle className="h-3 w-3 mr-1" />
                    Not Configured
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Database</span>
                {systemStatus?.database ? (
                  <Badge className="bg-green-500/20 text-green-600 border-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Connected
                  </Badge>
                ) : (
                  <Badge className="bg-red-500/20 text-red-600 border-0">
                    <XCircle className="h-3 w-3 mr-1" />
                    Not Connected
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">SportsData</span>
                {systemStatus?.sportsData ? (
                  <Badge className="bg-green-500/20 text-green-600 border-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Available
                  </Badge>
                ) : (
                  <Badge className="bg-red-500/20 text-red-600 border-0">
                    <XCircle className="h-3 w-3 mr-1" />
                    Not Configured
                  </Badge>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-4"
                onClick={() => refetchStatus()}
                data-testid="button-refresh-status"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh Status
              </Button>
              {systemStatus?.timestamp && (
                <p className="text-xs text-center text-muted-foreground">
                  Last checked: {new Date(systemStatus.timestamp).toLocaleTimeString()}
                </p>
              )}
            </CardContent>
          </Card>

          <Card data-testid="card-integration-audit" className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-purple-500" />
                Full Integration Audit
              </CardTitle>
              <CardDescription>
                Deep scan of all external services and API connections
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                View detailed status of all integrations including Apify, n8n, Twitter, Google, Gmail, Stripe, Database, and Claude AI.
              </p>
              <Button 
                variant="default"
                className="w-full"
                onClick={() => window.open("/api/admin/integrations-audit", "_blank")}
                data-testid="button-integration-audit"
              >
                <Key className="h-4 w-4 mr-2" />
                Run Full Integration Audit
              </Button>
            </CardContent>
          </Card>

          <Card data-testid="card-quick-links" className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-blue-500" />
                Quick Navigation
              </CardTitle>
              <CardDescription>
                Jump to admin sections
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">Intel & Analytics</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <Button 
                    variant="outline" 
                    className="justify-start"
                    onClick={() => setLocation("/admin")}
                    data-testid="link-command-center"
                  >
                    <Database className="h-4 w-4 mr-2" />
                    Command Center
                  </Button>
                  <Button 
                    variant="outline" 
                    className="justify-start"
                    onClick={() => setLocation("/admin/leads")}
                    data-testid="link-leads"
                  >
                    <Bell className="h-4 w-4 mr-2" />
                    Leads
                  </Button>
                  <Button 
                    variant="outline" 
                    className="justify-start"
                    onClick={() => setLocation("/admin/depth-charts")}
                    data-testid="link-depth-charts"
                  >
                    <Database className="h-4 w-4 mr-2" />
                    Depth Charts
                  </Button>
                  <Button 
                    variant="outline" 
                    className="justify-start"
                    onClick={() => setLocation("/admin/users")}
                    data-testid="link-users"
                  >
                    <Shield className="h-4 w-4 mr-2" />
                    Users
                  </Button>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">Data Management & Operations</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <Button 
                    variant="outline" 
                    className="justify-start"
                    onClick={() => setLocation("/admin/outreach")}
                    data-testid="link-outreach"
                  >
                    <Mail className="h-4 w-4 mr-2" />
                    Outreach
                  </Button>
                  <Button 
                    variant="outline" 
                    className="justify-start"
                    onClick={() => window.open("/database", "_self")}
                    data-testid="link-database"
                  >
                    <Database className="h-4 w-4 mr-2" />
                    Coach Database
                  </Button>
                  <Button 
                    variant="outline" 
                    className="justify-start"
                    onClick={() => setLocation("/admin/duplicates")}
                    data-testid="link-duplicates"
                  >
                    <Database className="h-4 w-4 mr-2" />
                    Duplicates
                  </Button>
                  <Button 
                    variant="outline" 
                    className="justify-start"
                    onClick={() => window.open("/intel", "_self")}
                    data-testid="link-portal-intel"
                  >
                    <Globe className="h-4 w-4 mr-2" />
                    Portal Intel
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
