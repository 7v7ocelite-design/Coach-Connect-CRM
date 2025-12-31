import { useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  DollarSign,
  UserPlus,
  Activity,
  CheckCircle,
  XCircle,
  ArrowRight,
  LogOut,
  Loader2,
  Target,
  Database,
  Zap
} from "lucide-react";
import { motion } from "framer-motion";
import type { DashboardStats } from "@shared/schema";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function formatTimeAgo(dateStr: string | null) {
  if (!dateStr) return "N/A";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}

export default function AdminDashboard() {
  const [, setLocation] = useLocation();
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
    },
  });

  const { data: overview, isLoading: overviewLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/admin/stats/overview"],
    queryFn: async () => {
      const res = await fetch("/api/admin/stats/overview", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch overview");
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
    refetchInterval: 30000,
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
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#2D6A4F]" />
      </div>
    );
  }

  if (!authStatus?.isAdmin) {
    return null;
  }

  const statCards = [
    { 
      title: "Total Users", 
      value: overview?.totalUsers || 0,
      subValue: `+${overview?.newUsersToday || 0} today`,
      icon: Users, 
    },
    { 
      title: "MRR Estimate", 
      value: formatCurrency(overview?.mrrEstimate || 0),
      subValue: `${overview?.activeSubscriptions || 0} active subs`,
      icon: DollarSign, 
    },
    { 
      title: "Leads Today", 
      value: overview?.newLeadsToday || 0,
      subValue: "From Twitter pipeline",
      icon: Target, 
    },
    { 
      title: "Actions Today", 
      value: overview?.adminActionsToday || 0,
      subValue: "Coach interactions",
      icon: Activity, 
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="font-heading text-2xl font-bold tracking-wider">
              <span className="text-gray-900">CFB</span>
              <span className="text-[#2D6A4F]"> COMMAND CENTER</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/admin">
              <Button variant="outline" size="sm" data-testid="button-admin-ops">
                Admin Ops
              </Button>
            </Link>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={handleLogout}
              className="text-gray-600 hover:text-red-600"
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4 mr-1" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          {overviewLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#2D6A4F]" />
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
                    <Card className="bg-white border-t-[3px] border-t-[#2D6A4F] shadow-sm hover:shadow-md transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                            <p className="text-3xl font-bold text-gray-900 mt-1" data-testid={`stat-${stat.title.toLowerCase().replace(/\s/g, '-')}`}>
                              {typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
                            </p>
                            <p className="text-xs text-gray-400 mt-1">{stat.subValue}</p>
                          </div>
                          <div className="p-3 rounded-full bg-[#2D6A4F]/10">
                            <stat.icon className="h-5 w-5 text-[#2D6A4F]" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="bg-white shadow-sm">
                  <CardHeader className="border-b border-gray-100">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <UserPlus className="h-5 w-5 text-[#2D6A4F]" />
                      Recent Activity
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    {overview?.recentActivity && overview.recentActivity.length > 0 ? (
                      <div className="divide-y divide-gray-100">
                        {overview.recentActivity.map((activity) => (
                          <div key={activity.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-[#2D6A4F]/10 flex items-center justify-center">
                                <Users className="h-4 w-4 text-[#2D6A4F]" />
                              </div>
                              <div>
                                <p className="font-medium text-gray-900">{activity.name}</p>
                                <p className="text-xs text-gray-500">
                                  {activity.type === 'signup' ? 'New signup' : activity.type}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs text-gray-400">{formatTimeAgo(activity.timestamp)}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="px-6 py-8 text-center text-gray-400">
                        No recent activity
                      </div>
                    )}
                    <div className="px-6 py-3 border-t border-gray-100">
                      <Link href="/admin/leads">
                        <Button variant="ghost" size="sm" className="text-[#2D6A4F] hover:text-[#2D6A4F]/80" data-testid="link-view-leads">
                          View All Leads <ArrowRight className="h-4 w-4 ml-1" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white shadow-sm">
                  <CardHeader className="border-b border-gray-100">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Zap className="h-5 w-5 text-[#2D6A4F]" />
                      Concierge Queue
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    {overview?.conciergeQueue && overview.conciergeQueue.length > 0 ? (
                      <div className="divide-y divide-gray-100">
                        {overview.conciergeQueue.filter((u) => !u.hasBoard).slice(0, 5).map((user) => (
                          <div key={user.userId} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50">
                            <div className="flex items-center gap-3">
                              <div className={`w-2 h-2 rounded-full ${user.hasBoard ? 'bg-green-500' : 'bg-amber-500'}`} />
                              <div>
                                <p className="font-medium text-gray-900">{user.userName}</p>
                                <p className="text-xs text-gray-500">{user.email}</p>
                              </div>
                            </div>
                            <Link href={`/admin/users/${user.userId}`}>
                              <Button size="sm" className="bg-[#2D6A4F] hover:bg-[#2D6A4F]/90 text-white" data-testid={`button-go-${user.userId}`}>
                                Go
                              </Button>
                            </Link>
                          </div>
                        ))}
                        {overview.conciergeQueue.filter((u) => !u.hasBoard).length === 0 && (
                          <div className="px-6 py-8 text-center text-gray-400">
                            All users have boards set up!
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="px-6 py-8 text-center text-gray-400">
                        No users in queue
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-white shadow-sm">
                <CardHeader className="border-b border-gray-100">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Database className="h-5 w-5 text-[#2D6A4F]" />
                    System Health
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="flex flex-wrap gap-6">
                    <div className="flex items-center gap-2">
                      {overview?.systemHealth?.database ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-500" />
                      )}
                      <span className="font-medium text-gray-700">Database</span>
                      <Badge variant={overview?.systemHealth?.database ? "default" : "destructive"} className={overview?.systemHealth?.database ? "bg-green-100 text-green-700" : ""}>
                        {overview?.systemHealth?.database ? "Online" : "Offline"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      {overview?.systemHealth?.twitter ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <XCircle className="h-5 w-5 text-amber-500" />
                      )}
                      <span className="font-medium text-gray-700">Twitter API</span>
                      <Badge variant={overview?.systemHealth?.twitter ? "default" : "secondary"} className={overview?.systemHealth?.twitter ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}>
                        {overview?.systemHealth?.twitter ? "Connected" : "Rate Limited"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      {overview?.systemHealth?.stripe ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-500" />
                      )}
                      <span className="font-medium text-gray-700">Stripe</span>
                      <Badge variant={overview?.systemHealth?.stripe ? "default" : "destructive"} className={overview?.systemHealth?.stripe ? "bg-green-100 text-green-700" : ""}>
                        {overview?.systemHealth?.stripe ? "Connected" : "Not Connected"}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}
