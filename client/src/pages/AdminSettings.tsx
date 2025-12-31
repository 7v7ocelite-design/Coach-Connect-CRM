import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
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
  Globe
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

export default function AdminSettings() {
  const [, setLocation] = useLocation();
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
    },
  });

  const { data: gmailStatus, isLoading: gmailLoading, refetch: refetchGmail } = useQuery({
    queryKey: ["/api/admin/gmail/status"],
    queryFn: async () => {
      const res = await fetch("/api/admin/gmail/status", { credentials: "include" });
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
            <div>
              <h1 className="text-3xl font-heading font-bold">Admin Settings</h1>
              <p className="text-muted-foreground">Manage system configuration and integrations</p>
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

              <Button 
                variant="outline" 
                className="w-full"
                onClick={() => refetchGmail()}
                data-testid="button-refresh-gmail"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh Status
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

          <Card data-testid="card-quick-links">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-green-500" />
                Quick Navigation
              </CardTitle>
              <CardDescription>
                Jump to admin sections
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => setLocation("/admin/dashboard")}
                data-testid="link-dashboard"
              >
                <Database className="h-4 w-4 mr-2" />
                Activity Dashboard
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => setLocation("/admin/users")}
                data-testid="link-users"
              >
                <Shield className="h-4 w-4 mr-2" />
                User Management
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => setLocation("/admin/leads")}
                data-testid="link-leads"
              >
                <Bell className="h-4 w-4 mr-2" />
                Lead Management
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => setLocation("/admin/outreach")}
                data-testid="link-outreach"
              >
                <Mail className="h-4 w-4 mr-2" />
                Outreach CRM
              </Button>
            </CardContent>
          </Card>

          <Card data-testid="card-api-status">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5 text-amber-500" />
                API Connections
              </CardTitle>
              <CardDescription>
                External service integrations
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">Stripe Payments</span>
                <Badge className="bg-green-500/20 text-green-600 border-0">Active</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Anthropic AI</span>
                <Badge className="bg-green-500/20 text-green-600 border-0">Active</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Twitter/X API</span>
                <Badge className="bg-amber-500/20 text-amber-600 border-0">Rate Limited</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Google Search</span>
                <Badge className="bg-amber-500/20 text-amber-600 border-0">Check Config</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
