import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import Layout from "@/components/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Flame, Zap, ClipboardList, Loader2, Users, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";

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

const FILTER_OPTIONS = [
  { value: "all", label: "All" },
  { value: "new_head_coach", label: "Coaching Changes" },
  { value: "staff_opening", label: "Staff Openings" },
  { value: "roster_need", label: "Roster Needs" },
];

const ALERT_TYPE_LABELS: Record<string, string> = {
  new_head_coach: "New Head Coach",
  new_coordinator: "New Coordinator",
  new_position_coach: "New Position Coach",
  staff_opening: "Staff Opening",
  roster_need: "Roster Need",
  portal_window: "Portal Window",
};

function getPriorityBadge(priority: string) {
  switch (priority) {
    case "hot":
      return <Badge className="bg-red-500 text-white"><Flame className="h-3 w-3 mr-1" /> HOT</Badge>;
    case "new":
      return <Badge className="bg-orange-500 text-white"><Zap className="h-3 w-3 mr-1" /> NEW</Badge>;
    default:
      return <Badge className="bg-blue-500 text-white"><ClipboardList className="h-3 w-3 mr-1" /> OPEN</Badge>;
  }
}

function getDaysUntilExpiry(expiresAt: string | null) {
  if (!expiresAt) return null;
  const now = new Date();
  const expires = new Date(expiresAt);
  const diffTime = expires.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : null;
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function Opportunities() {
  const [filter, setFilter] = useState("all");

  const { data: alerts = [], isLoading } = useQuery<OpportunityAlert[]>({
    queryKey: ["/api/opportunities", filter],
    queryFn: async () => {
      const params = filter !== "all" ? `?type=${filter}` : "";
      const res = await fetch(`/api/opportunities${params}`);
      if (!res.ok) throw new Error("Failed to fetch opportunities");
      return res.json();
    },
  });

  const featuredAlert = alerts.find(a => a.isFeatured);
  const regularAlerts = alerts.filter(a => !a.isFeatured);

  return (
    <Layout>
      <div className="bg-gradient-to-b from-gray-50 to-white min-h-screen py-12">
        <div className="container mx-auto px-4 max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-10"
          >
            <h1 className="text-4xl md:text-5xl font-heading font-bold text-gray-900 mb-4">
              <Flame className="inline h-10 w-10 text-red-500 mr-2" />
              Recruiting Opportunities
            </h1>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Openings and changes that create YOUR chance to get recruited
            </p>
          </motion.div>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {FILTER_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                variant={filter === opt.value ? "default" : "outline"}
                onClick={() => setFilter(opt.value)}
                className={filter === opt.value ? "bg-[#D4A843] hover:bg-[#B8912F]" : ""}
                data-testid={`filter-${opt.value}`}
              >
                {opt.label}
              </Button>
            ))}
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-[#D4A843]" />
            </div>
          ) : alerts.length === 0 ? (
            <Card className="bg-white shadow-sm">
              <CardContent className="p-12 text-center">
                <ClipboardList className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 text-lg">No active opportunities right now. Check back soon!</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {featuredAlert && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className="bg-gradient-to-r from-[#D4A843]/10 to-white border-2 border-[#D4A843] shadow-lg" data-testid={`alert-featured-${featuredAlert.id}`}>
                    <CardContent className="p-8">
                      <div className="flex flex-wrap items-center gap-3 mb-4">
                        {getPriorityBadge(featuredAlert.priority)}
                        <Badge variant="outline" className="border-[#D4A843] text-[#D4A843]">FEATURED</Badge>
                        <Badge variant="secondary">{ALERT_TYPE_LABELS[featuredAlert.alertType] || featuredAlert.alertType}</Badge>
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">{featuredAlert.headline}</h2>
                      {featuredAlert.schoolName && (
                        <p className="text-lg text-gray-700 font-medium mb-4">{featuredAlert.schoolName}</p>
                      )}
                      {featuredAlert.whyItMatters && (
                        <div className="bg-white/80 rounded-lg p-4 mb-4">
                          <h4 className="font-semibold text-gray-800 mb-1">Why It Matters</h4>
                          <p className="text-gray-600">{featuredAlert.whyItMatters}</p>
                        </div>
                      )}
                      {featuredAlert.positionsAffected && featuredAlert.positionsAffected.length > 0 && (
                        <div className="mb-4">
                          <h4 className="font-semibold text-gray-800 mb-2">Positions Affected</h4>
                          <div className="flex flex-wrap gap-2">
                            {featuredAlert.positionsAffected.map((pos) => (
                              <Badge key={pos} variant="secondary">{pos}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {featuredAlert.actionToTake && (
                        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                          <h4 className="font-semibold text-green-800 mb-1">Action to Take</h4>
                          <p className="text-green-700">{featuredAlert.actionToTake}</p>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-4 mt-6">
                        <Link href={`/database?school=${encodeURIComponent(featuredAlert.schoolName || "")}`}>
                          <Button className="bg-[#D4A843] hover:bg-[#B8912F]" data-testid="button-view-coaches">
                            <Users className="h-4 w-4 mr-2" />
                            View Coaches
                          </Button>
                        </Link>
                        {featuredAlert.sourceUrl && (
                          <a href={featuredAlert.sourceUrl} target="_blank" rel="noopener noreferrer">
                            <Button variant="outline">
                              <ExternalLink className="h-4 w-4 mr-2" />
                              Source
                            </Button>
                          </a>
                        )}
                        <span className="text-sm text-gray-500">
                          Posted {formatDate(featuredAlert.createdAt)}
                          {getDaysUntilExpiry(featuredAlert.expiresAt) && (
                            <> &bull; Expires in {getDaysUntilExpiry(featuredAlert.expiresAt)} days</>
                          )}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {regularAlerts.map((alert, idx) => (
                  <motion.div
                    key={alert.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                  >
                    <Card className="bg-white shadow-sm hover:shadow-md transition-shadow h-full" data-testid={`alert-${alert.id}`}>
                      <CardContent className="p-6">
                        <div className="flex flex-wrap items-center gap-2 mb-3">
                          {getPriorityBadge(alert.priority)}
                          <Badge variant="secondary">{ALERT_TYPE_LABELS[alert.alertType] || alert.alertType}</Badge>
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 mb-1">{alert.headline}</h3>
                        {alert.schoolName && (
                          <p className="text-gray-700 font-medium mb-3">{alert.schoolName}</p>
                        )}
                        {alert.whyItMatters && (
                          <div className="bg-gray-50 rounded-lg p-3 mb-3">
                            <h4 className="font-semibold text-gray-800 text-sm mb-1">Why It Matters</h4>
                            <p className="text-gray-600 text-sm">{alert.whyItMatters}</p>
                          </div>
                        )}
                        {alert.positionsAffected && alert.positionsAffected.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {alert.positionsAffected.slice(0, 5).map((pos) => (
                              <Badge key={pos} variant="outline" className="text-xs">{pos}</Badge>
                            ))}
                            {alert.positionsAffected.length > 5 && (
                              <Badge variant="outline" className="text-xs">+{alert.positionsAffected.length - 5}</Badge>
                            )}
                          </div>
                        )}
                        {alert.actionToTake && (
                          <p className="text-sm text-green-700 mb-3"><strong>Action:</strong> {alert.actionToTake}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 mt-4 pt-3 border-t">
                          <Link href={`/database?school=${encodeURIComponent(alert.schoolName || "")}`}>
                            <Button size="sm" className="bg-[#D4A843] hover:bg-[#B8912F]">
                              <Users className="h-3 w-3 mr-1" />
                              View Coaches
                            </Button>
                          </Link>
                          <span className="text-xs text-gray-400">
                            {formatDate(alert.createdAt)}
                            {getDaysUntilExpiry(alert.expiresAt) && (
                              <> &bull; {getDaysUntilExpiry(alert.expiresAt)}d left</>
                            )}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
