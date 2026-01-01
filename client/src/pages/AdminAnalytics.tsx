import { useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  BarChart3,
  Users,
  Eye,
  TrendingUp,
  ArrowLeft,
  Loader2,
  ExternalLink,
  Globe
} from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

interface AnalyticsData {
  totalViews: number;
  uniqueVisitors: number;
  loggedInUsers: number;
  topPages: Array<{ path: string; views: number; uniqueVisitors: number }>;
  viewsByDay: Array<{ date: string; views: number; uniqueVisitors: number }>;
  topReferrers: Array<{ referrer: string | null; count: number }>;
}

export default function AdminAnalytics() {
  const [, setLocation] = useLocation();
  
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
    },
  });

  const { data: analytics, isLoading: analyticsLoading } = useQuery<AnalyticsData>({
    queryKey: ["/api/admin/analytics"],
    queryFn: async () => {
      const res = await fetch("/api/admin/analytics?days=30", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch analytics");
      return res.json();
    },
    enabled: !!authStatus?.isAdmin,
    refetchInterval: 60000,
  });

  useEffect(() => {
    if (!authLoading && !authStatus?.isAdmin) {
      setLocation("/admin/login");
    }
  }, [authStatus, authLoading, setLocation]);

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

  const formatPath = (path: string) => {
    if (path === "/") return "Home";
    return path.replace(/^\//, "").replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setLocation("/admin")}
              data-testid="button-back-admin"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Admin
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <BarChart3 className="h-6 w-6 text-[#D4AF37]" />
                Site Analytics
              </h1>
              <p className="text-sm text-gray-500">Last 30 days of visitor data</p>
            </div>
          </div>
        </div>

        {analyticsLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#2D6A4F]" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card data-testid="card-total-views">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-100 rounded-lg">
                      <Eye className="h-6 w-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Total Page Views</p>
                      <p className="text-3xl font-bold text-gray-900">
                        {analytics?.totalViews?.toLocaleString() || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card data-testid="card-unique-visitors">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-green-100 rounded-lg">
                      <Users className="h-6 w-6 text-green-600" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Unique Visitors</p>
                      <p className="text-3xl font-bold text-gray-900">
                        {analytics?.uniqueVisitors?.toLocaleString() || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card data-testid="card-logged-in">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-100 rounded-lg">
                      <TrendingUp className="h-6 w-6 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Logged In Users</p>
                      <p className="text-3xl font-bold text-gray-900">
                        {analytics?.loggedInUsers?.toLocaleString() || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card data-testid="card-traffic-chart">
              <CardHeader>
                <CardTitle className="text-lg">Traffic Over Time</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  {analytics?.viewsByDay && analytics.viewsByDay.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analytics.viewsByDay}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="date" 
                          tickFormatter={(value) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        />
                        <YAxis />
                        <Tooltip 
                          labelFormatter={(value) => new Date(value).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="views" 
                          stroke="#2D6A4F" 
                          strokeWidth={2}
                          name="Page Views"
                        />
                        <Line 
                          type="monotone" 
                          dataKey="uniqueVisitors" 
                          stroke="#D4AF37" 
                          strokeWidth={2}
                          name="Unique Visitors"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-500">
                      No data yet. Views will appear as visitors browse the site.
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card data-testid="card-top-pages">
                <CardHeader>
                  <CardTitle className="text-lg">Top Pages</CardTitle>
                </CardHeader>
                <CardContent>
                  {analytics?.topPages && analytics.topPages.length > 0 ? (
                    <div className="space-y-3">
                      {analytics.topPages.map((page, index) => (
                        <div 
                          key={page.path}
                          className="flex items-center justify-between py-2 border-b last:border-0"
                          data-testid={`row-page-${index}`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-gray-500 w-6">
                              {index + 1}.
                            </span>
                            <span className="font-medium">{formatPath(page.path)}</span>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            <span>{page.views} views</span>
                            <span>{page.uniqueVisitors} visitors</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-8">No page data yet</p>
                  )}
                </CardContent>
              </Card>

              <Card data-testid="card-top-referrers">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    Top Referrers
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {analytics?.topReferrers && analytics.topReferrers.length > 0 ? (
                    <div className="space-y-3">
                      {analytics.topReferrers.map((ref, index) => (
                        <div 
                          key={ref.referrer || "direct"}
                          className="flex items-center justify-between py-2 border-b last:border-0"
                          data-testid={`row-referrer-${index}`}
                        >
                          <div className="flex items-center gap-2">
                            <ExternalLink className="h-4 w-4 text-gray-400" />
                            <span className="font-medium truncate max-w-[200px]">
                              {ref.referrer || "Direct Traffic"}
                            </span>
                          </div>
                          <span className="text-sm text-gray-500">{ref.count} visits</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-8">No referrer data yet</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
