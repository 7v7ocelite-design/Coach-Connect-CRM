import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { 
  Users, 
  LayoutDashboard,
  UserCog,
  RefreshCw,
  Newspaper,
  MessageSquare,
  AlertTriangle,
  Settings,
  LogOut,
  Loader2,
  Search,
  Download,
  Crown,
  X
} from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";

const SIDEBAR_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/admin/dashboard" },
  { label: "Users", icon: UserCog, href: "/admin/users", active: true },
  { label: "Coach Sync", icon: RefreshCw, href: "/admin" },
  { label: "Portal News", icon: Newspaper, href: "/admin" },
  { label: "Messages", icon: MessageSquare, href: "/admin" },
  { label: "Alerts", icon: AlertTriangle, href: "/admin" },
  { label: "Settings", icon: Settings, href: "/admin" },
];

type User = {
  id: string;
  name: string | null;
  email: string;
  createdAt: string | null;
  subscriptionStatus: string | null;
  subscriptionCurrentPeriodEnd: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  isAdmin: boolean | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  profileEmail: string | null;
  position: string | null;
  currentSchool: string | null;
  graduationYear: number | null;
  height: string | null;
  weight: number | null;
  gpa: string | null;
  twitterHandle: string | null;
  filmLink: string | null;
  hudlLink: string | null;
  bio: string | null;
};

function formatDate(dateStr: string | null) {
  if (!dateStr) return "N/A";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function AdminUsers() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
    },
  });

  const { data: users = [], isLoading: usersLoading, refetch } = useQuery<User[]>({
    queryKey: ["/api/admin/users", statusFilter, searchQuery],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter && statusFilter !== "all") params.set("status", statusFilter);
      if (searchQuery) params.set("search", searchQuery);
      
      const res = await fetch(`/api/admin/users?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
  });

  const updateSubscriptionMutation = useMutation({
    mutationFn: async ({ userId, status }: { userId: string; status: string }) => {
      const res = await fetch(`/api/admin/users/${userId}/subscription`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update subscription");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({ title: "Subscription updated successfully" });
      setSelectedUser(null);
    },
    onError: () => {
      toast({ title: "Failed to update subscription", variant: "destructive" });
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

  const handleExportCSV = () => {
    const headers = ["Name", "Email", "Phone", "Position", "School", "GPA", "Film Link", "Twitter", "Status", "Signup Date"];
    const rows = users.map(u => [
      u.firstName || u.lastName ? `${u.firstName || ""} ${u.lastName || ""}`.trim() : (u.name || ""),
      u.profileEmail || u.email || "",
      u.phone || "",
      u.position || "",
      u.currentSchool || "",
      u.gpa || "",
      u.filmLink || u.hudlLink || "",
      u.twitterHandle || "",
      u.subscriptionStatus === "active" ? "Premium" : "Free",
      formatDate(u.createdAt),
    ]);
    
    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users_export_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGrantPremium = () => {
    if (selectedUser) {
      updateSubscriptionMutation.mutate({ userId: selectedUser.id, status: "active" });
    }
  };

  const handleRevokePremium = () => {
    if (selectedUser) {
      updateSubscriptionMutation.mutate({ userId: selectedUser.id, status: "inactive" });
    }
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
              <h1 className="text-3xl font-bold text-gray-900">Users</h1>
              <p className="text-gray-600 mt-1">Manage platform users and subscriptions</p>
            </div>
            <Button onClick={handleExportCSV} data-testid="button-export-csv">
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>

          <Card className="bg-white shadow-sm">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search by name or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                    data-testid="input-search"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-40" data-testid="select-status-filter">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Users</SelectItem>
                    <SelectItem value="premium">Premium</SelectItem>
                    <SelectItem value="free">Free</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {usersLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                </div>
              ) : users.length === 0 ? (
                <p className="text-sm text-gray-400 italic text-center py-12">No users found</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-sm text-gray-500 border-b">
                        <th className="pb-3 font-medium">Name</th>
                        <th className="pb-3 font-medium">Position</th>
                        <th className="pb-3 font-medium">School</th>
                        <th className="pb-3 font-medium text-center">GPA</th>
                        <th className="pb-3 font-medium text-center">Film</th>
                        <th className="pb-3 font-medium text-center">Phone</th>
                        <th className="pb-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {users.map((user) => (
                        <tr 
                          key={user.id} 
                          className="text-sm cursor-pointer hover:bg-gray-50 transition-colors"
                          onClick={() => setSelectedUser(user)}
                          data-testid={`row-user-${user.id}`}
                        >
                          <td className="py-4 font-medium text-gray-900">
                            {user.firstName || user.lastName 
                              ? `${user.firstName || ""} ${user.lastName || ""}`.trim() 
                              : (user.name || "—")}
                          </td>
                          <td className="py-4">
                            {user.position ? (
                              <Badge variant="outline" className="border-[#D4A843]/50 text-[#D4A843]">{user.position}</Badge>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td className="py-4 text-gray-600">{user.currentSchool || "—"}</td>
                          <td className="py-4 text-center text-gray-600">{user.gpa || "—"}</td>
                          <td className="py-4 text-center">
                            {user.filmLink || user.hudlLink ? (
                              <span className="text-green-600">✓</span>
                            ) : (
                              <span className="text-gray-300">✗</span>
                            )}
                          </td>
                          <td className="py-4 text-center">
                            {user.phone ? (
                              <span className="text-green-600">✓</span>
                            ) : (
                              <span className="text-gray-300">✗</span>
                            )}
                          </td>
                          <td className="py-4">
                            {user.subscriptionStatus === "active" ? (
                              <Badge className="bg-[#D4A843] text-white">Premium</Badge>
                            ) : user.isAdmin ? (
                              <Badge className="bg-purple-100 text-purple-700">Admin</Badge>
                            ) : (
                              <Badge variant="secondary">Free</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-4 text-sm text-gray-500">
                Showing {users.length} user{users.length !== 1 ? "s" : ""}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </main>

      <Dialog open={!!selectedUser} onOpenChange={() => setSelectedUser(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              User Details
            </DialogTitle>
          </DialogHeader>
          
          {selectedUser && (
            <div className="space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Name</span>
                  <span className="text-sm font-medium">
                    {selectedUser.firstName || selectedUser.lastName 
                      ? `${selectedUser.firstName || ""} ${selectedUser.lastName || ""}`.trim() 
                      : (selectedUser.name || "—")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Email</span>
                  <span className="text-sm font-medium">{selectedUser.profileEmail || selectedUser.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Phone</span>
                  <span className="text-sm font-medium">{selectedUser.phone || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Twitter</span>
                  <span className="text-sm font-medium">{selectedUser.twitterHandle || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Status</span>
                  <span>
                    {selectedUser.subscriptionStatus === "active" ? (
                      <Badge className="bg-[#D4A843] text-white">Premium</Badge>
                    ) : (
                      <Badge variant="secondary">Free</Badge>
                    )}
                  </span>
                </div>
              </div>

              <div className="border-t pt-4">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Athlete Profile</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Position</span>
                    <span className="font-medium">{selectedUser.position || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">School</span>
                    <span>{selectedUser.currentSchool || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Graduation</span>
                    <span>{selectedUser.graduationYear || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">GPA</span>
                    <span>{selectedUser.gpa || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Height</span>
                    <span>{selectedUser.height || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Weight</span>
                    <span>{selectedUser.weight ? `${selectedUser.weight} lbs` : "—"}</span>
                  </div>
                  {(selectedUser.filmLink || selectedUser.hudlLink) && (
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500">Film Link</span>
                      <a 
                        href={selectedUser.filmLink || selectedUser.hudlLink || ""}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#D4A843] hover:underline text-xs"
                      >
                        View Film →
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {selectedUser.bio && (
                <div className="border-t pt-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-2">Bio</h4>
                  <p className="text-sm text-gray-600">{selectedUser.bio}</p>
                </div>
              )}

              <div className="border-t pt-4">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Subscription Info</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Signup Date</span>
                    <span>{formatDate(selectedUser.createdAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Stripe Customer ID</span>
                    <span className="font-mono text-xs">{selectedUser.stripeCustomerId || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Subscription ID</span>
                    <span className="font-mono text-xs">{selectedUser.stripeSubscriptionId || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Period End</span>
                    <span>{formatDate(selectedUser.subscriptionCurrentPeriodEnd)}</span>
                  </div>
                </div>
              </div>

              <div className="border-t pt-4">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Actions</h4>
                <div className="flex gap-2">
                  {selectedUser.subscriptionStatus === "active" ? (
                    <Button 
                      variant="destructive" 
                      size="sm"
                      onClick={handleRevokePremium}
                      disabled={updateSubscriptionMutation.isPending}
                      data-testid="button-revoke-premium"
                    >
                      <X className="h-4 w-4 mr-1" />
                      Revoke Premium
                    </Button>
                  ) : (
                    <Button 
                      size="sm"
                      onClick={handleGrantPremium}
                      disabled={updateSubscriptionMutation.isPending}
                      className="bg-[#D4A843] hover:bg-[#B8912F]"
                      data-testid="button-grant-premium"
                    >
                      <Crown className="h-4 w-4 mr-1" />
                      Grant Premium
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedUser(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
