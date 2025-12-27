import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  MapPin,
  Twitter,
  Newspaper,
  Clock,
  User,
  Building2,
  ArrowRight
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface PendingUpdate {
  id: string;
  coachId: string;
  detectedSchool: string | null;
  detectedPosition: string | null;
  previousSchool: string | null;
  previousPosition: string | null;
  source: string;
  sourceUrl: string | null;
  sourceText: string | null;
  confidenceScore: number;
  status: string;
  detectedAt: string;
  coach?: {
    id: string;
    firstName: string;
    lastName: string;
    twitter: string | null;
    socialMedia: string | null;
  };
}

export function CoachMovementsAdmin() {
  const [activeTab, setActiveTab] = useState("pending");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery<{ updates: PendingUpdate[] }>({
    queryKey: ["/api/admin/pending-coach-updates", activeTab === "pending" ? "pending" : undefined],
    queryFn: async () => {
      const url = activeTab === "pending" 
        ? "/api/admin/pending-coach-updates?status=pending"
        : "/api/admin/pending-coach-updates";
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch updates");
      return res.json();
    },
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "dismissed" }) => {
      const res = await fetch(`/api/admin/pending-coach-updates/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to review update");
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pending-coach-updates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/coaches"] });
      toast({
        title: variables.status === "approved" ? "Update Approved" : "Update Dismissed",
        description: variables.status === "approved" 
          ? "Coach information has been updated."
          : "The detected movement has been dismissed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to process review",
        variant: "destructive",
      });
    },
  });

  const scanMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/scan-coach-movements", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to start scan");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pending-coach-updates"] });
      toast({
        title: "Scan Complete",
        description: `Scanned ${data.results?.twitterScanned || 0} Twitter profiles and ${data.results?.googleNewsScanned || 0} news searches. Found ${data.results?.movementsDetected || 0} potential movements.`,
      });
    },
    onError: () => {
      toast({
        title: "Scan Failed",
        description: "Failed to scan coach movements. Check server logs.",
        variant: "destructive",
      });
    },
  });

  const updates = data?.updates || [];
  const pendingUpdates = updates.filter(u => u.status === "pending");
  const reviewedUpdates = updates.filter(u => u.status !== "pending");

  const getSourceIcon = (source: string) => {
    switch (source) {
      case "twitter_bio":
      case "twitter_tweet":
        return <Twitter className="h-4 w-4" />;
      case "google_news":
        return <Newspaper className="h-4 w-4" />;
      default:
        return <AlertTriangle className="h-4 w-4" />;
    }
  };

  const getSourceLabel = (source: string) => {
    switch (source) {
      case "twitter_bio":
        return "Twitter Bio";
      case "twitter_tweet":
        return "Twitter Post";
      case "google_news":
        return "Google News";
      default:
        return source;
    }
  };

  const getConfidenceBadge = (score: number) => {
    if (score >= 0.8) {
      return <Badge className="bg-green-100 text-green-800 border-green-200">High ({Math.round(score * 100)}%)</Badge>;
    } else if (score >= 0.6) {
      return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Medium ({Math.round(score * 100)}%)</Badge>;
    } else {
      return <Badge className="bg-gray-100 text-gray-800 border-gray-200">Low ({Math.round(score * 100)}%)</Badge>;
    }
  };

  const renderUpdateCard = (update: PendingUpdate, showActions: boolean = true) => (
    <Card key={update.id} className="border-l-4 border-l-amber-400" data-testid={`movement-card-${update.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-3">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-gray-500" />
              <span className="font-semibold text-lg">
                {update.coach?.firstName} {update.coach?.lastName}
              </span>
              {update.coach?.twitter && (
                <span className="text-sm text-gray-500">{update.coach.twitter}</span>
              )}
            </div>

            <div className="flex items-center gap-2 text-sm">
              <div className="flex items-center gap-1 text-gray-600">
                <Building2 className="h-4 w-4" />
                <span>{update.previousSchool || "Unknown"}</span>
                {update.previousPosition && (
                  <span className="text-gray-400">({update.previousPosition})</span>
                )}
              </div>
              <ArrowRight className="h-4 w-4 text-amber-500" />
              <div className="flex items-center gap-1 text-amber-700 font-medium">
                <MapPin className="h-4 w-4" />
                <span>{update.detectedSchool || "Unknown School"}</span>
                {update.detectedPosition && (
                  <span className="text-amber-600">({update.detectedPosition})</span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="flex items-center gap-1">
                {getSourceIcon(update.source)}
                {getSourceLabel(update.source)}
              </Badge>
              {getConfidenceBadge(update.confidenceScore)}
              <div className="flex items-center gap-1 text-xs text-gray-500">
                <Clock className="h-3 w-3" />
                {formatDistanceToNow(new Date(update.detectedAt), { addSuffix: true })}
              </div>
            </div>

            {update.sourceText && (
              <div className="bg-gray-50 rounded-md p-3 text-sm text-gray-700 border">
                <p className="line-clamp-3">"{update.sourceText}"</p>
                {update.sourceUrl && (
                  <a 
                    href={update.sourceUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-xs mt-1 block"
                  >
                    View Source
                  </a>
                )}
              </div>
            )}

            {update.status !== "pending" && (
              <Badge 
                variant={update.status === "approved" ? "default" : "secondary"}
                className={update.status === "approved" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}
              >
                {update.status === "approved" ? "Approved" : "Dismissed"}
              </Badge>
            )}
          </div>

          {showActions && update.status === "pending" && (
            <div className="flex flex-col gap-2">
              <Button
                size="sm"
                onClick={() => reviewMutation.mutate({ id: update.id, status: "approved" })}
                disabled={reviewMutation.isPending}
                className="bg-green-600 hover:bg-green-700"
                data-testid={`approve-movement-${update.id}`}
              >
                <CheckCircle2 className="h-4 w-4 mr-1" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => reviewMutation.mutate({ id: update.id, status: "dismissed" })}
                disabled={reviewMutation.isPending}
                data-testid={`dismiss-movement-${update.id}`}
              >
                <XCircle className="h-4 w-4 mr-1" />
                Dismiss
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Coach Movement Detection</h2>
          <p className="text-gray-500">Monitor and review detected coach job changes</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => refetch()}
            disabled={isLoading}
            data-testid="refresh-movements"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={() => scanMutation.mutate()}
            disabled={scanMutation.isPending}
            className="bg-[#D4A843] hover:bg-[#C49933] text-white"
            data-testid="scan-movements"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${scanMutation.isPending ? "animate-spin" : ""}`} />
            {scanMutation.isPending ? "Scanning..." : "Run Scan"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Pending Review</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <span className="text-2xl font-bold">{pendingUpdates.length}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              <span className="text-2xl font-bold">{updates.filter(u => u.status === "approved").length}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Dismissed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-gray-500" />
              <span className="text-2xl font-bold">{updates.filter(u => u.status === "dismissed").length}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending" data-testid="tab-pending-movements">
            Pending ({pendingUpdates.length})
          </TabsTrigger>
          <TabsTrigger value="all" data-testid="tab-all-movements">
            All History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4 space-y-4">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : pendingUpdates.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-gray-500">
                <CheckCircle2 className="h-12 w-12 mx-auto mb-4 text-green-300" />
                <p>No pending coach movements to review.</p>
                <p className="text-sm mt-2">Run a scan to check for new movements.</p>
              </CardContent>
            </Card>
          ) : (
            pendingUpdates.map(update => renderUpdateCard(update))
          )}
        </TabsContent>

        <TabsContent value="all" className="mt-4 space-y-4">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : updates.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-gray-500">
                <p>No movement history found.</p>
              </CardContent>
            </Card>
          ) : (
            updates.map(update => renderUpdateCard(update, false))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
