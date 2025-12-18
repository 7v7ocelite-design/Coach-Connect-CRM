import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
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
  Plus,
  Pencil,
  Trash2,
  Flame,
  Zap,
  ClipboardList
} from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";

const SIDEBAR_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/admin/dashboard" },
  { label: "Users", icon: UserCog, href: "/admin/users" },
  { label: "Coach Sync", icon: RefreshCw, href: "/admin/sync" },
  { label: "Opportunities", icon: Flame, href: "/admin/opportunities", active: true },
  { label: "Portal News", icon: Newspaper, href: "/admin" },
  { label: "Messages", icon: MessageSquare, href: "/admin" },
  { label: "Settings", icon: Settings, href: "/admin" },
];

const ALERT_TYPES = [
  { value: "new_head_coach", label: "New Head Coach" },
  { value: "new_coordinator", label: "New Coordinator" },
  { value: "new_position_coach", label: "New Position Coach" },
  { value: "staff_opening", label: "Staff Opening" },
  { value: "roster_need", label: "Roster Need" },
  { value: "portal_window", label: "Portal Window" },
];

const PRIORITY_OPTIONS = [
  { value: "hot", label: "HOT", icon: Flame, color: "text-red-500" },
  { value: "new", label: "NEW", icon: Zap, color: "text-orange-500" },
  { value: "open", label: "OPEN", icon: ClipboardList, color: "text-blue-500" },
];

const POSITIONS = ["QB", "RB", "WR", "TE", "OL", "DL", "LB", "DB", "K/P", "ATH"];

type OpportunityAlert = {
  id: string;
  alertType: string;
  priority: string;
  schoolName: string | null;
  headline: string;
  description: string | null;
  whyItMatters: string | null;
  actionToTake: string | null;
  positionsAffected: string[] | null;
  coachName: string | null;
  sourceUrl: string | null;
  isFeatured: boolean | null;
  isActive: boolean | null;
  expiresAt: string | null;
  createdAt: string | null;
};

const emptyForm = {
  alertType: "new_head_coach",
  priority: "hot",
  schoolName: "",
  headline: "",
  description: "",
  whyItMatters: "",
  actionToTake: "",
  positionsAffected: [] as string[],
  coachName: "",
  sourceUrl: "",
  isFeatured: false,
  isActive: true,
  expiresAt: "",
};

function formatDate(dateStr: string | null) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function AdminOpportunities() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAlert, setEditingAlert] = useState<OpportunityAlert | null>(null);
  const [form, setForm] = useState(emptyForm);
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
    },
  });

  const { data: alerts = [], isLoading: alertsLoading } = useQuery<OpportunityAlert[]>({
    queryKey: ["/api/admin/opportunities"],
    queryFn: async () => {
      const res = await fetch("/api/admin/opportunities", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch opportunities");
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
  });

  const { data: schools = [] } = useQuery<string[]>({
    queryKey: ["/api/admin/schools"],
    queryFn: async () => {
      const res = await fetch("/api/admin/schools", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof emptyForm) => {
      const res = await fetch("/api/admin/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...data,
          expiresAt: data.expiresAt ? new Date(data.expiresAt).toISOString() : null,
        }),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/opportunities"] });
      toast({ title: "Opportunity created successfully" });
      setIsFormOpen(false);
      setForm(emptyForm);
    },
    onError: () => {
      toast({ title: "Failed to create opportunity", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof emptyForm> }) => {
      const res = await fetch(`/api/admin/opportunities/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...data,
          expiresAt: data.expiresAt ? new Date(data.expiresAt).toISOString() : null,
        }),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/opportunities"] });
      toast({ title: "Opportunity updated successfully" });
      setIsFormOpen(false);
      setEditingAlert(null);
      setForm(emptyForm);
    },
    onError: () => {
      toast({ title: "Failed to update opportunity", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/opportunities/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/opportunities"] });
      toast({ title: "Opportunity deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete opportunity", variant: "destructive" });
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

  const openCreateForm = () => {
    setEditingAlert(null);
    setForm(emptyForm);
    setIsFormOpen(true);
  };

  const openEditForm = (alert: OpportunityAlert) => {
    setEditingAlert(alert);
    setForm({
      alertType: alert.alertType,
      priority: alert.priority || "open",
      schoolName: alert.schoolName || "",
      headline: alert.headline,
      description: alert.description || "",
      whyItMatters: alert.whyItMatters || "",
      actionToTake: alert.actionToTake || "",
      positionsAffected: alert.positionsAffected || [],
      coachName: alert.coachName || "",
      sourceUrl: alert.sourceUrl || "",
      isFeatured: alert.isFeatured || false,
      isActive: alert.isActive ?? true,
      expiresAt: alert.expiresAt ? new Date(alert.expiresAt).toISOString().split("T")[0] : "",
    });
    setIsFormOpen(true);
  };

  const handleSubmit = () => {
    if (editingAlert) {
      updateMutation.mutate({ id: editingAlert.id, data: form });
    } else {
      createMutation.mutate(form);
    }
  };

  const togglePosition = (pos: string) => {
    setForm(prev => ({
      ...prev,
      positionsAffected: prev.positionsAffected.includes(pos)
        ? prev.positionsAffected.filter(p => p !== pos)
        : [...prev.positionsAffected, pos]
    }));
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
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Opportunity Alerts</h1>
              <p className="text-gray-600 mt-1">Manage recruiting opportunities and alerts</p>
            </div>
            <Button onClick={openCreateForm} className="bg-[#D4A843] hover:bg-[#B8912F]" data-testid="button-create">
              <Plus className="h-4 w-4 mr-2" />
              Create Alert
            </Button>
          </div>

          <Card className="bg-white shadow-sm">
            <CardContent className="p-6">
              {alertsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                </div>
              ) : alerts.length === 0 ? (
                <p className="text-sm text-gray-400 italic text-center py-12">No opportunities created yet</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-sm text-gray-500 border-b">
                        <th className="pb-3 font-medium">Headline</th>
                        <th className="pb-3 font-medium">School</th>
                        <th className="pb-3 font-medium">Type</th>
                        <th className="pb-3 font-medium">Priority</th>
                        <th className="pb-3 font-medium">Status</th>
                        <th className="pb-3 font-medium">Created</th>
                        <th className="pb-3 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {alerts.map((alert) => (
                        <tr key={alert.id} className="text-sm" data-testid={`row-alert-${alert.id}`}>
                          <td className="py-4 font-medium text-gray-900 max-w-xs truncate">
                            {alert.isFeatured && <Flame className="inline h-4 w-4 text-orange-500 mr-1" />}
                            {alert.headline}
                          </td>
                          <td className="py-4 text-gray-600">{alert.schoolName || "—"}</td>
                          <td className="py-4">
                            <Badge variant="secondary">
                              {ALERT_TYPES.find(t => t.value === alert.alertType)?.label || alert.alertType}
                            </Badge>
                          </td>
                          <td className="py-4">
                            {alert.priority === "hot" && <Badge className="bg-red-500 text-white">HOT</Badge>}
                            {alert.priority === "new" && <Badge className="bg-orange-500 text-white">NEW</Badge>}
                            {alert.priority === "open" && <Badge className="bg-blue-500 text-white">OPEN</Badge>}
                          </td>
                          <td className="py-4">
                            {alert.isActive ? (
                              <Badge className="bg-green-100 text-green-700">Active</Badge>
                            ) : (
                              <Badge variant="secondary">Inactive</Badge>
                            )}
                          </td>
                          <td className="py-4 text-gray-500">{formatDate(alert.createdAt)}</td>
                          <td className="py-4">
                            <div className="flex gap-2">
                              <Button size="sm" variant="ghost" onClick={() => openEditForm(alert)} data-testid={`edit-${alert.id}`}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                className="text-red-600 hover:text-red-700"
                                onClick={() => deleteMutation.mutate(alert.id)}
                                data-testid={`delete-${alert.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </main>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingAlert ? "Edit Opportunity" : "Create Opportunity Alert"}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Alert Type</Label>
                <Select value={form.alertType} onValueChange={(v) => setForm(prev => ({ ...prev, alertType: v }))}>
                  <SelectTrigger data-testid="select-alert-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ALERT_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={form.priority} onValueChange={(v) => setForm(prev => ({ ...prev, priority: v }))}>
                  <SelectTrigger data-testid="select-priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>School Name</Label>
              <Input 
                value={form.schoolName}
                onChange={(e) => setForm(prev => ({ ...prev, schoolName: e.target.value }))}
                placeholder="e.g., Texas Tech University"
                list="schools-list"
                data-testid="input-school"
              />
              <datalist id="schools-list">
                {schools.slice(0, 50).map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div className="space-y-2">
              <Label>Headline</Label>
              <Input 
                value={form.headline}
                onChange={(e) => setForm(prev => ({ ...prev, headline: e.target.value }))}
                placeholder="e.g., Texas Tech Hires New Head Coach"
                data-testid="input-headline"
              />
            </div>

            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Textarea 
                value={form.description}
                onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Additional details..."
                data-testid="input-description"
              />
            </div>

            <div className="space-y-2">
              <Label>Why It Matters</Label>
              <Textarea 
                value={form.whyItMatters}
                onChange={(e) => setForm(prev => ({ ...prev, whyItMatters: e.target.value }))}
                placeholder="e.g., New head coaches rebuild rosters. This is your window to get noticed."
                data-testid="input-why"
              />
            </div>

            <div className="space-y-2">
              <Label>Action to Take</Label>
              <Textarea 
                value={form.actionToTake}
                onChange={(e) => setForm(prev => ({ ...prev, actionToTake: e.target.value }))}
                placeholder="e.g., Contact the new staff within 2 weeks of hire"
                data-testid="input-action"
              />
            </div>

            <div className="space-y-2">
              <Label>Positions Affected</Label>
              <div className="flex flex-wrap gap-2">
                {POSITIONS.map((pos) => (
                  <div key={pos} className="flex items-center space-x-2">
                    <Checkbox 
                      id={`pos-${pos}`}
                      checked={form.positionsAffected.includes(pos)}
                      onCheckedChange={() => togglePosition(pos)}
                      data-testid={`checkbox-${pos}`}
                    />
                    <label htmlFor={`pos-${pos}`} className="text-sm">{pos}</label>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Coach Name (optional)</Label>
                <Input 
                  value={form.coachName}
                  onChange={(e) => setForm(prev => ({ ...prev, coachName: e.target.value }))}
                  placeholder="e.g., John Smith"
                  data-testid="input-coach"
                />
              </div>

              <div className="space-y-2">
                <Label>Source URL (optional)</Label>
                <Input 
                  value={form.sourceUrl}
                  onChange={(e) => setForm(prev => ({ ...prev, sourceUrl: e.target.value }))}
                  placeholder="https://..."
                  data-testid="input-source"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Expires At (optional)</Label>
              <Input 
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm(prev => ({ ...prev, expiresAt: e.target.value }))}
                data-testid="input-expires"
              />
            </div>

            <div className="flex items-center gap-6">
              <div className="flex items-center space-x-2">
                <Switch 
                  id="featured"
                  checked={form.isFeatured}
                  onCheckedChange={(v) => setForm(prev => ({ ...prev, isFeatured: v }))}
                  data-testid="switch-featured"
                />
                <Label htmlFor="featured">Featured</Label>
              </div>

              <div className="flex items-center space-x-2">
                <Switch 
                  id="active"
                  checked={form.isActive}
                  onCheckedChange={(v) => setForm(prev => ({ ...prev, isActive: v }))}
                  data-testid="switch-active"
                />
                <Label htmlFor="active">Active</Label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsFormOpen(false)}>Cancel</Button>
            <Button 
              onClick={handleSubmit}
              disabled={!form.headline || createMutation.isPending || updateMutation.isPending}
              className="bg-[#D4A843] hover:bg-[#B8912F]"
              data-testid="button-submit"
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingAlert ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
