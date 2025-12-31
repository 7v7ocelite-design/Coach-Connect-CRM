import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User, MapPin, Trophy } from "lucide-react";

interface PlayerLead {
  id: string;
  playerName: string | null;
  position: string | null;
  currentSchool: string | null;
  confidenceScore: number | null;
  leadStatus: string | null;
}

export default function PlayerCards() {
  const { data, isLoading } = useQuery<{ leads: PlayerLead[] }>({
    queryKey: ["/api/admin/leads"],
    queryFn: async () => {
      const res = await fetch("/api/admin/leads?limit=10", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch leads");
      return res.json();
    },
  });

  const leads = data?.leads?.slice(0, 10) || [];

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="pt-6 h-32 bg-gray-100" />
          </Card>
        ))}
      </div>
    );
  }

  if (leads.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <User className="h-12 w-12 mx-auto mb-2 opacity-50" />
        <p>No player leads found</p>
      </div>
    );
  }

  const getConfidenceColor = (score: number | null) => {
    if (!score) return "bg-gray-100 text-gray-600";
    if (score >= 80) return "bg-green-100 text-green-700";
    if (score >= 60) return "bg-yellow-100 text-yellow-700";
    return "bg-gray-100 text-gray-600";
  };

  const getStatusColor = (status: string | null) => {
    switch (status) {
      case "new": return "bg-blue-500";
      case "contacted": return "bg-purple-500";
      case "qualified": return "bg-green-500";
      case "converted": return "bg-emerald-600";
      default: return "bg-gray-400";
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold flex items-center gap-2">
        <Trophy className="h-5 w-5 text-amber-500" />
        Latest Player Leads
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {leads.map((lead) => (
          <Card 
            key={lead.id} 
            className="hover:shadow-lg transition-shadow border-t-4 border-t-primary"
            data-testid={`player-card-${lead.id}`}
          >
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <User className="h-5 w-5 text-primary" />
                  </div>
                </div>
                <Badge className={`${getStatusColor(lead.leadStatus)} text-white text-[10px]`}>
                  {lead.leadStatus || "new"}
                </Badge>
              </div>
              
              <div>
                <h4 className="font-semibold text-sm truncate" data-testid={`player-name-${lead.id}`}>
                  {lead.playerName || "Unknown Player"}
                </h4>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                  <span className="font-medium text-primary">{lead.position || "N/A"}</span>
                </p>
              </div>

              <div className="flex items-center gap-1 text-xs text-gray-500">
                <MapPin className="h-3 w-3" />
                <span className="truncate">{lead.currentSchool || "Unknown School"}</span>
              </div>

              {lead.confidenceScore && (
                <div className={`text-center py-1 rounded text-xs font-medium ${getConfidenceColor(lead.confidenceScore)}`}>
                  {lead.confidenceScore}% confidence
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
