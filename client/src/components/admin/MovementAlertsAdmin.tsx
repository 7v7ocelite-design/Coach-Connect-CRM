import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { CheckCircle, XCircle, Search, AlertTriangle, Twitter, MapPin, ArrowRight, Loader2, History } from "lucide-react";

interface MovementAlert {
  id: string;
  coachId: string;
  coachName: string;
  databaseSchool: string | null;
  incomingSchool: string | null;
  source: string | null;
  twitterConfirmed: boolean | null;
  twitterConfidenceScore: number | null;
  twitterBioText: string | null;
  twitterEvidenceUrl: string | null;
  status: string;
  resolvedBy: string | null;
  resolvedAt: string | null;
  detectedAt: string;
  createdAt: string;
}

interface CoachMovementHistory {
  id: string;
  coachId: string;
  previousSchool: string | null;
  newSchool: string | null;
  previousPosition: string | null;
  newPosition: string | null;
  moveDate: string;
  source: string | null;
  sourceUrl: string | null;
  notes: string | null;
  verifiedBy: string | null;
  createdAt: string;
}

export default function MovementAlertsAdmin() {
  const queryClient = useQueryClient();
  const [selectedCoachId, setSelectedCoachId] = useState<string | null>(null);
  const [checkingTwitter, setCheckingTwitter] = useState<string | null>(null);

  const { data: alertsData, isLoading } = useQuery({
    queryKey: ["/api/admin/movement-alerts"],
    queryFn: async () => {
      const res = await fetch("/api/admin/movement-alerts");
      if (!res.ok) throw new Error("Failed to fetch alerts");
      return res.json();
    },
  });

  const { data: historyData } = useQuery({
    queryKey: ["/api/admin/coaches", selectedCoachId, "movement-history"],
    queryFn: async () => {
      const res = await fetch(`/api/admin/coaches/${selectedCoachId}/movement-history`);
      if (!res.ok) throw new Error("Failed to fetch history");
      return res.json();
    },
    enabled: !!selectedCoachId,
  });

  const resolveMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "confirmed" | "dismissed" }) => {
      const res = await fetch(`/api/admin/movement-alerts/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error("Failed to resolve alert");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/movement-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/movement-alerts/count"] });
    },
  });

  const twitterCheckMutation = useMutation({
    mutationFn: async (id: string) => {
      setCheckingTwitter(id);
      const res = await fetch(`/api/admin/movement-alerts/${id}/twitter-check`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to check Twitter");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/movement-alerts"] });
    },
    onSettled: () => {
      setCheckingTwitter(null);
    },
  });

  const alerts: MovementAlert[] = alertsData?.alerts || [];
  const pendingAlerts = alerts.filter((a) => a.status === "pending");
  const resolvedAlerts = alerts.filter((a) => a.status !== "pending");
  const history: CoachMovementHistory[] = historyData?.history || [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {pendingAlerts.length === 0 && resolvedAlerts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            No movement alerts detected. Alerts will appear here when a coach's school changes during Green Book syncs.
          </CardContent>
        </Card>
      ) : (
        <>
          {pendingAlerts.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                Pending Alerts ({pendingAlerts.length})
              </h3>
              
              {pendingAlerts.map((alert) => (
                <Card key={alert.id} className="border-l-4 border-l-red-500" data-testid={`alert-card-${alert.id}`}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div className="space-y-3 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="destructive" className="flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            MOVEMENT DETECTED
                          </Badge>
                          <span className="text-xs text-gray-500">
                            {format(new Date(alert.detectedAt), "MMM d, yyyy h:mm a")}
                          </span>
                        </div>
                        
                        <div>
                          <p className="font-semibold text-lg">{alert.coachName}</p>
                          <div className="flex items-center gap-2 mt-2 text-sm">
                            <span className="flex items-center gap-1 text-gray-600">
                              <MapPin className="h-4 w-4" />
                              Database: <span className="font-medium">{alert.databaseSchool || "Unknown"}</span>
                            </span>
                            <ArrowRight className="h-4 w-4 text-amber-500" />
                            <span className="flex items-center gap-1 text-amber-600">
                              <MapPin className="h-4 w-4" />
                              Green Book: <span className="font-semibold">{alert.incomingSchool || "Unknown"} (NEW)</span>
                            </span>
                          </div>
                        </div>

                        {alert.twitterConfirmed !== null && (
                          <div className={`p-3 rounded-lg ${alert.twitterConfirmed ? "bg-green-50 border border-green-200" : "bg-gray-50 border border-gray-200"}`}>
                            <div className="flex items-center gap-2">
                              <Twitter className="h-4 w-4 text-blue-500" />
                              <span className="font-medium">
                                {alert.twitterConfirmed 
                                  ? `Twitter confirms: ${Math.round((alert.twitterConfidenceScore || 0) * 100)}%` 
                                  : "Twitter: No confirmation found"}
                              </span>
                            </div>
                            {alert.twitterBioText && (
                              <p className="text-sm text-gray-600 mt-1 italic">"{alert.twitterBioText}"</p>
                            )}
                            {alert.twitterEvidenceUrl && (
                              <a 
                                href={alert.twitterEvidenceUrl} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-xs text-blue-500 hover:underline mt-1 inline-block"
                              >
                                View Profile →
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 ml-4">
                        <Button
                          size="sm"
                          variant="default"
                          className="bg-green-600 hover:bg-green-700"
                          onClick={() => resolveMutation.mutate({ id: alert.id, action: "confirmed" })}
                          disabled={resolveMutation.isPending}
                          data-testid={`confirm-move-${alert.id}`}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Confirm Move
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => resolveMutation.mutate({ id: alert.id, action: "dismissed" })}
                          disabled={resolveMutation.isPending}
                          data-testid={`keep-current-${alert.id}`}
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          Keep Current
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => twitterCheckMutation.mutate(alert.id)}
                          disabled={checkingTwitter === alert.id}
                          data-testid={`research-${alert.id}`}
                        >
                          {checkingTwitter === alert.id ? (
                            <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                          ) : (
                            <Search className="h-4 w-4 mr-1" />
                          )}
                          Research
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedCoachId(selectedCoachId === alert.coachId ? null : alert.coachId)}
                          data-testid={`history-${alert.id}`}
                        >
                          <History className="h-4 w-4 mr-1" />
                          History
                        </Button>
                      </div>
                    </div>

                    {selectedCoachId === alert.coachId && history.length > 0 && (
                      <div className="mt-4 pt-4 border-t">
                        <h4 className="text-sm font-semibold mb-2 flex items-center gap-1">
                          <History className="h-4 w-4" />
                          Movement History
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {history.map((h, idx) => (
                            <div key={h.id} className="flex items-center gap-1 text-xs">
                              <span className="font-medium">{h.previousSchool || "?"}</span>
                              <ArrowRight className="h-3 w-3 text-gray-400" />
                              <span className="font-medium">{h.newSchool || "?"}</span>
                              <span className="text-gray-400">
                                ({format(new Date(h.moveDate), "yyyy")})
                              </span>
                              {idx < history.length - 1 && <span className="mx-1 text-gray-300">|</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {resolvedAlerts.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold flex items-center gap-2 text-gray-600">
                <CheckCircle className="h-5 w-5 text-green-500" />
                Resolved ({resolvedAlerts.length})
              </h3>
              
              <div className="grid gap-3">
                {resolvedAlerts.slice(0, 10).map((alert) => (
                  <Card key={alert.id} className="bg-gray-50" data-testid={`resolved-alert-${alert.id}`}>
                    <CardContent className="py-3 px-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge variant={alert.status === "confirmed" ? "default" : "secondary"}>
                          {alert.status}
                        </Badge>
                        <span className="font-medium">{alert.coachName}</span>
                        <span className="text-sm text-gray-500">
                          {alert.databaseSchool} → {alert.incomingSchool}
                        </span>
                      </div>
                      <span className="text-xs text-gray-400">
                        {alert.resolvedAt && format(new Date(alert.resolvedAt), "MMM d, yyyy")}
                      </span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
