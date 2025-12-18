import { useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  CreditCard, 
  Database, 
  Bell, 
  DollarSign,
  LayoutDashboard,
  UserCog,
  RefreshCw,
  Newspaper,
  MessageSquare,
  AlertTriangle,
  Settings,
  LogOut,
  Loader2
} from "lucide-react";
import { motion } from "framer-motion";

const SIDEBAR_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/admin/dashboard", active: true },
  { label: "Users", icon: UserCog, href: "/admin/users" },
  { label: "Coach Sync", icon: RefreshCw, href: "/admin" },
  { label: "Portal News", icon: Newspaper, href: "/admin" },
  { label: "Messages", icon: MessageSquare, href: "/admin" },
  { label: "Alerts", icon: AlertTriangle, href: "/admin" },
  { label: "Settings", icon: Settings, href: "/admin" },
];

function formatDate(dateStr: string | null) {
  if (!dateStr) return "N/A";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

export default function AdminDashboard() {
  const [, setLocation] = useLocation();
  
  console.log("[DASHBOARD] Page loaded");
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      console.log("[DASHBOARD] Checking session...");
      const res = await fetch("/api/admin/check", { credentials: "include" });
      const data = await res.json();
      console.log("[DASHBOARD] Session check result:", data);
      console.log("[DASHBOARD] Session valid:", data.isAdmin === true);
      return data;
    },
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["/api/admin/stats"],
    queryFn: async () => {
      const res = await fetch("/api/admin/stats", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
  });

  const { data: recentUsers = [], isLoading: usersLoading } = useQuery({
    queryKey: ["/api/admin/recent-users"],
    queryFn: async () => {
      const res = await fetch("/api/admin/recent-users", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
  });

  useEffect(() => {
    console.log("[DASHBOARD] useEffect - authLoading:", authLoading, "isAdmin:", authStatus?.isAdmin);
    if (!authLoading && !authStatus?.isAdmin) {
      console.log("[DASHBOARD] Not authenticated, redirecting to login...");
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

  const statCards = [
    { 
      title: "Total Users", 
      value: stats?.totalUsers || 0, 
      icon: Users, 
      color: "text-blue-600",
      bg: "bg-blue-50"
    },
    { 
      title: "Paid Subscribers", 
      value: stats?.paidSubscribers || 0, 
      icon: CreditCard, 
      color: "text-green-600",
      bg: "bg-green-50"
    },
    { 
      title: "Total Coaches", 
      value: stats?.totalCoaches || 0, 
      icon: Database, 
      color: "text-purple-600",
      bg: "bg-purple-50"
    },
    { 
      title: "Coaching Alerts", 
      value: stats?.coachingAlerts || 0, 
      icon: Bell, 
      color: "text-orange-600",
      bg: "bg-orange-50"
    },
  ];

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
          className="space-y-8"
        >
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-600 mt-1">Overview of your platform metrics</p>
          </div>

          {statsLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {statCards.map((stat, index) => (
                  <motion.div
                    key={stat.title}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <Card className="bg-white shadow-sm hover:shadow-md transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                            <p className="text-3xl font-bold text-gray-900 mt-1" data-testid={`stat-${stat.title.toLowerCase().replace(/\s/g, '-')}`}>
                              {stat.value.toLocaleString()}
                            </p>
                          </div>
                          <div className={`p-3 rounded-full ${stat.bg}`}>
                            <stat.icon className={`h-6 w-6 ${stat.color}`} />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="bg-white shadow-sm lg:col-span-1">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <DollarSign className="h-5 w-5 text-green-600" />
                      Monthly Revenue
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-4xl font-bold text-gray-900" data-testid="stat-monthly-revenue">
                      {formatCurrency(stats?.monthlyRevenue || 0)}
                    </p>
                    <p className="text-sm text-gray-500 mt-2">
                      Based on {stats?.paidSubscribers || 0} active subscribers at $19.99/month
                    </p>
                    
                    <div className="mt-6 pt-4 border-t">
                      <h4 className="text-sm font-medium text-gray-700 mb-3">Recent Payments</h4>
                      <p className="text-sm text-gray-400 italic">No payment history available</p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white shadow-sm lg:col-span-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-blue-600" />
                      Recent Users
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {usersLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                      </div>
                    ) : recentUsers.length === 0 ? (
                      <p className="text-sm text-gray-400 italic text-center py-8">No users found</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="text-left text-sm text-gray-500 border-b">
                              <th className="pb-3 font-medium">Name</th>
                              <th className="pb-3 font-medium">Email</th>
                              <th className="pb-3 font-medium">Signup Date</th>
                              <th className="pb-3 font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {recentUsers.map((user: any) => (
                              <tr key={user.id} className="text-sm" data-testid={`row-user-${user.id}`}>
                                <td className="py-3 font-medium text-gray-900">{user.name || "—"}</td>
                                <td className="py-3 text-gray-600">{user.email}</td>
                                <td className="py-3 text-gray-500">{formatDate(user.createdAt)}</td>
                                <td className="py-3">
                                  {user.subscriptionStatus === "active" ? (
                                    <Badge className="bg-green-100 text-green-700">Premium</Badge>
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
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}
