import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Crown, 
  Search, 
  CheckCircle2, 
  XCircle, 
  Users, 
  Building2,
  Loader2,
  ExternalLink,
  RefreshCw,
  Radar
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface GMStats {
  totalGMs: number;
  schoolsWithGM: number;
  pendingReview: number;
  schoolsWithoutGM: number;
}

interface GMDiscovery {
  id: string;
  schoolId: string | null;
  schoolName: string;
  gmName: string | null;
  gmTitle: string | null;
  gmEmail: string | null;
  gmTwitter: string | null;
  gmPhone: string | null;
  discoverySource: string | null;
  tweetUrl: string | null;
  confidence: number | null;
  status: string;
  createdAt: string;
}

export default function GMDiscoveryDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isScanning, setIsScanning] = useState(false);
  const [isCrawling, setIsCrawling] = useState(false);

  const { data: stats, isLoading: statsLoading } = useQuery<GMStats>({
    queryKey: ["/api/admin/gm/stats"],
    staleTime: 30000,
  });

  const { data: discoveries = [], isLoading: discoveriesLoading } = useQuery<GMDiscovery[]>({
    queryKey: ["/api/admin/gm/discoveries"],
    staleTime: 30000,
  });

  const scanMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/gm/scan", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to scan");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/gm/stats"] });
      toast({
        title: "Scan Complete",
        description: `Identified ${data.identified} GMs from existing coaches.`,
      });
    },
    onError: () => {
      toast({
        title: "Scan Failed",
        description: "Could not complete the GM scan.",
        variant: "destructive",
      });
    },
  });

  const crawlMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/gm/crawl", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 10 }),
      });
      if (!res.ok) throw new Error("Failed to crawl");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/gm/discoveries"] });
      toast({
        title: "Crawl Complete",
        description: `Processed ${data.processed} schools, found ${data.found} potential GMs.`,
      });
    },
    onError: () => {
      toast({
        title: "Crawl Failed",
        description: "Could not complete the Twitter crawl.",
        variant: "destructive",
      });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/gm/approve/${id}`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to approve");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/gm/discoveries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/gm/stats"] });
      toast({
        title: "GM Approved",
        description: "Added to the coach database.",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/gm/reject/${id}`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to reject");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/gm/discoveries"] });
      toast({
        title: "GM Rejected",
        description: "Discovery has been dismissed.",
      });
    },
  });

  const handleScan = async () => {
    setIsScanning(true);
    try {
      await scanMutation.mutateAsync();
    } finally {
      setIsScanning(false);
    }
  };

  const handleCrawl = async () => {
    setIsCrawling(true);
    try {
      await crawlMutation.mutateAsync();
    } finally {
      setIsCrawling(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-2 border-amber-200 bg-gradient-to-br from-white to-amber-50/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-bebas text-2xl tracking-wide">
            <Crown className="h-6 w-6 text-amber-500" />
            GM Discovery System
          </CardTitle>
          <CardDescription>
            Identify and track General Managers, Directors of Player Personnel, and key recruiting contacts
          </CardDescription>
        </CardHeader>
        <CardContent>
          {statsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="text-center p-4 bg-amber-50 rounded-lg border border-amber-200">
                <p className="text-3xl font-bold text-amber-700">{stats?.totalGMs || 0}</p>
                <p className="text-sm text-amber-600">Total GMs</p>
              </div>
              <div className="text-center p-4 bg-green-50 rounded-lg border border-green-200">
                <p className="text-3xl font-bold text-green-700">{stats?.schoolsWithGM || 0}</p>
                <p className="text-sm text-green-600">Schools with GMs</p>
              </div>
              <div className="text-center p-4 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-3xl font-bold text-blue-700">{stats?.pendingReview || 0}</p>
                <p className="text-sm text-blue-600">Pending Review</p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-3xl font-bold text-gray-700">{stats?.schoolsWithoutGM || 0}</p>
                <p className="text-sm text-gray-600">Schools Missing GMs</p>
              </div>
            </div>
          )}

          <div className="flex gap-4">
            <Button 
              onClick={handleScan}
              disabled={isScanning}
              className="bg-amber-600 hover:bg-amber-700"
              data-testid="button-scan-gms"
            >
              {isScanning ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Search className="h-4 w-4 mr-2" />
              )}
              Scan Existing Coaches
            </Button>
            
            <Button
              onClick={handleCrawl}
              disabled={isCrawling}
              variant="outline"
              className="border-amber-300"
              data-testid="button-crawl-twitter"
            >
              {isCrawling ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Radar className="h-4 w-4 mr-2" />
              )}
              Crawl Twitter for GMs
            </Button>
          </div>
        </CardContent>
      </Card>

      {discoveries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Pending Discoveries ({discoveries.length})
            </CardTitle>
            <CardDescription>
              Review and approve discovered GMs to add them to the database
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {discoveries.map((discovery) => (
                <div 
                  key={discovery.id}
                  className="p-4 border rounded-lg bg-white hover:border-amber-300 transition-colors"
                  data-testid={`card-discovery-${discovery.id}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        <span className="font-semibold">{discovery.schoolName}</span>
                      </div>
                      
                      <div>
                        <p className="font-medium text-lg">{discovery.gmName || 'Unknown'}</p>
                        <p className="text-sm text-muted-foreground">{discovery.gmTitle}</p>
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-2">
                        {discovery.gmTwitter && (
                          <Badge variant="outline" className="text-xs">
                            @{discovery.gmTwitter}
                          </Badge>
                        )}
                        {discovery.gmEmail && (
                          <Badge variant="outline" className="text-xs">
                            {discovery.gmEmail}
                          </Badge>
                        )}
                        <Badge 
                          className={
                            discovery.confidence && discovery.confidence >= 0.8 
                              ? "bg-green-100 text-green-800" 
                              : discovery.confidence && discovery.confidence >= 0.6
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-gray-100 text-gray-800"
                          }
                        >
                          {Math.round((discovery.confidence || 0) * 100)}% confidence
                        </Badge>
                        <Badge variant="secondary">{discovery.discoverySource}</Badge>
                      </div>
                      
                      {discovery.tweetUrl && (
                        <a 
                          href={discovery.tweetUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                        >
                          View source tweet <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => approveMutation.mutate(discovery.id)}
                        disabled={approveMutation.isPending}
                        className="bg-green-600 hover:bg-green-700"
                        data-testid={`button-approve-${discovery.id}`}
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => rejectMutation.mutate(discovery.id)}
                        disabled={rejectMutation.isPending}
                        className="border-red-300 text-red-600 hover:bg-red-50"
                        data-testid={`button-reject-${discovery.id}`}
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
