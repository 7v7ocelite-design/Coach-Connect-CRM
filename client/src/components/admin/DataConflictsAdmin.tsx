import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  AlertTriangle, 
  Check, 
  X, 
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Shield,
  ArrowRight
} from "lucide-react";

interface PendingFieldUpdate {
  id: string;
  coachId: string;
  fieldName: string;
  currentValue: string | null;
  incomingValue: string | null;
  source: string;
  status: string;
  createdAt: string;
  coach?: {
    name: string;
    schoolName: string;
  };
}

export function DataConflictsAdmin() {
  const queryClient = useQueryClient();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedCoaches, setExpandedCoaches] = useState<Set<string>>(new Set());

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["/api/admin/pending-field-updates"],
    queryFn: async () => {
      const res = await fetch("/api/admin/pending-field-updates?status=pending");
      if (!res.ok) throw new Error("Failed to fetch conflicts");
      return res.json();
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'approved' | 'rejected' }) => {
      const res = await fetch(`/api/admin/pending-field-updates/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error("Failed to resolve conflict");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pending-field-updates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/coaches"] });
    },
  });

  const bulkResolveMutation = useMutation({
    mutationFn: async ({ ids, action }: { ids: string[]; action: 'approved' | 'rejected' }) => {
      const res = await fetch(`/api/admin/pending-field-updates/bulk-resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, action }),
      });
      if (!res.ok) throw new Error("Failed to bulk resolve");
      return res.json();
    },
    onSuccess: () => {
      setSelectedIds(new Set());
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pending-field-updates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/coaches"] });
    },
  });

  const updates: PendingFieldUpdate[] = data?.updates || [];
  
  const groupedByCoach = updates.reduce((acc, update) => {
    const key = update.coachId;
    if (!acc[key]) {
      acc[key] = {
        coach: update.coach,
        updates: [],
      };
    }
    acc[key].updates.push(update);
    return acc;
  }, {} as Record<string, { coach: any; updates: PendingFieldUpdate[] }>);

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === updates.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(updates.map(u => u.id)));
    }
  };

  const toggleExpanded = (coachId: string) => {
    const newSet = new Set(expandedCoaches);
    if (newSet.has(coachId)) {
      newSet.delete(coachId);
    } else {
      newSet.add(coachId);
    }
    setExpandedCoaches(newSet);
  };

  const getFieldLabel = (field: string) => {
    const labels: Record<string, string> = {
      phone: "Phone",
      email: "Email",
      twitter: "Twitter",
      socialMedia: "Social Media",
      positionTitle: "Position",
      schoolName: "School",
      conference: "Conference",
      division: "Division",
    };
    return labels[field] || field;
  };

  const getSourceLabel = (source: string) => {
    const labels: Record<string, string> = {
      manual_import: "CSV Import",
      green_book: "Green Book",
      twitter_api: "Twitter API",
    };
    return labels[source] || source;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <RefreshCw className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading pending conflicts...</p>
        </CardContent>
      </Card>
    );
  }

  if (updates.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Shield className="h-12 w-12 text-green-500 mx-auto mb-4" />
          <h3 className="font-semibold text-lg">No Pending Conflicts</h3>
          <p className="text-muted-foreground">All data is in sync. No conflicts need review.</p>
          <Button 
            variant="outline" 
            className="mt-4"
            onClick={() => refetch()}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Data Conflicts ({updates.length})
              </CardTitle>
              <CardDescription>
                Review field changes detected during import. Your existing data is protected until you approve changes.
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2 mb-4 p-3 bg-muted rounded-lg">
              <span className="text-sm font-medium">{selectedIds.size} selected</span>
              <div className="flex-1" />
              <Button
                size="sm"
                variant="outline"
                onClick={() => bulkResolveMutation.mutate({ 
                  ids: Array.from(selectedIds), 
                  action: 'rejected' 
                })}
                disabled={bulkResolveMutation.isPending}
              >
                <X className="h-4 w-4 mr-1" />
                Keep All Mine
              </Button>
              <Button
                size="sm"
                onClick={() => bulkResolveMutation.mutate({ 
                  ids: Array.from(selectedIds), 
                  action: 'approved' 
                })}
                disabled={bulkResolveMutation.isPending}
              >
                <Check className="h-4 w-4 mr-1" />
                Accept All New
              </Button>
            </div>
          )}

          <div className="flex items-center gap-2 mb-4">
            <Checkbox
              checked={selectedIds.size === updates.length && updates.length > 0}
              onCheckedChange={toggleSelectAll}
              data-testid="checkbox-select-all"
            />
            <span className="text-sm text-muted-foreground">Select all</span>
          </div>

          <div className="space-y-4">
            {Object.entries(groupedByCoach).map(([coachId, { coach, updates: coachUpdates }]) => (
              <Card key={coachId} className="border-amber-200">
                <CardHeader className="pb-2">
                  <div 
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => toggleExpanded(coachId)}
                  >
                    <div className="flex items-center gap-3">
                      <div>
                        <h4 className="font-semibold">{coach?.name || "Unknown Coach"}</h4>
                        <p className="text-sm text-muted-foreground">{coach?.schoolName}</p>
                      </div>
                      <Badge variant="secondary">{coachUpdates.length} conflicts</Badge>
                    </div>
                    {expandedCoaches.has(coachId) ? (
                      <ChevronUp className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </CardHeader>
                
                {expandedCoaches.has(coachId) && (
                  <CardContent className="pt-0">
                    <div className="divide-y">
                      {coachUpdates.map((update) => (
                        <div key={update.id} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex items-start gap-3">
                            <Checkbox
                              checked={selectedIds.has(update.id)}
                              onCheckedChange={() => toggleSelect(update.id)}
                              className="mt-1"
                              data-testid={`checkbox-conflict-${update.id}`}
                            />
                            
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-2">
                                <Badge variant="outline">{getFieldLabel(update.fieldName)}</Badge>
                                <span className="text-xs text-muted-foreground">
                                  from {getSourceLabel(update.source)}
                                </span>
                              </div>
                              
                              <div className="grid grid-cols-[1fr,auto,1fr] gap-2 items-center text-sm">
                                <div className="bg-green-50 p-2 rounded border border-green-200">
                                  <div className="text-xs text-muted-foreground mb-1">Current (yours)</div>
                                  <div className="font-medium truncate">
                                    {update.currentValue || <em className="text-muted-foreground">empty</em>}
                                  </div>
                                </div>
                                
                                <ArrowRight className="h-4 w-4 text-muted-foreground" />
                                
                                <div className="bg-amber-50 p-2 rounded border border-amber-200">
                                  <div className="text-xs text-muted-foreground mb-1">Incoming (new)</div>
                                  <div className="font-medium truncate">
                                    {update.incomingValue || <em className="text-muted-foreground">empty</em>}
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => resolveMutation.mutate({ id: update.id, action: 'rejected' })}
                                disabled={resolveMutation.isPending}
                                data-testid={`button-keep-${update.id}`}
                              >
                                Keep Mine
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => resolveMutation.mutate({ id: update.id, action: 'approved' })}
                                disabled={resolveMutation.isPending}
                                data-testid={`button-use-new-${update.id}`}
                              >
                                Use New
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default DataConflictsAdmin;
