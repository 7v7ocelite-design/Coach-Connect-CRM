import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Users, TrendingUp, Clock, CheckCircle, ExternalLink, Sparkles, Search, XCircle, UserPlus, Trash2, Loader2, UserCheck } from "lucide-react";
import { format, isAfter, subDays } from "date-fns";
import PlayerCards from "@/components/admin/PlayerCards";
import { useToast } from "@/hooks/use-toast";

// Sanitize n8n placeholder data like {{ $json.player_name }}
const cleanLeadText = (text: string | null, fallback = "Unknown"): string => {
  if (!text) return fallback;
  if (text.includes("{{") || text.includes("$json")) return fallback;
  return text.trim();
};

interface PlayerLead {
  id: string;
  playerName: string | null;
  twitterHandle: string | null;
  position: string | null;
  currentSchool: string | null;
  eligibility: string | null;
  tweetText: string | null;
  tweetUrl: string | null;
  postedAt: string | null;
  leadStatus: string | null;
  priority: string | null;
  notes: string | null;
  contactedAt: string | null;
  confidenceScore: number | null;
  createdAt: string | null;
}

interface LeadStats {
  total: number;
  highConfidence: number;
  newLeads: number;
  contacted: number;
}

export default function AdminLeads() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [convertModal, setConvertModal] = useState<PlayerLead | null>(null);
  const [assignModal, setAssignModal] = useState<PlayerLead | null>(null);

  const { data: statsData } = useQuery<LeadStats>({
    queryKey: ["/api/admin/leads/stats"],
    queryFn: async () => {
      const res = await fetch("/api/admin/leads/stats", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
  });

  const { data: leadsData, isLoading } = useQuery<{ leads: PlayerLead[] }>({
    queryKey: ["/api/admin/leads"],
    queryFn: async () => {
      const res = await fetch("/api/admin/leads", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch leads");
      return res.json();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<PlayerLead> }) => {
      const res = await fetch(`/api/admin/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(updates),
      });
      if (!res.ok) throw new Error("Failed to update lead");
      return res.json();
    },
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey: ["/api/admin/leads"] });
      const previousLeads = queryClient.getQueryData<{ leads: PlayerLead[] }>(["/api/admin/leads"]);
      queryClient.setQueryData<{ leads: PlayerLead[] }>(["/api/admin/leads"], (old) => ({
        leads: (old?.leads || []).map((lead) =>
          lead.id === id ? { ...lead, ...updates } : lead
        ),
      }));
      return { previousLeads };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousLeads) {
        queryClient.setQueryData(["/api/admin/leads"], context.previousLeads);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/leads/stats"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/leads/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete lead");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/leads/stats"] });
    },
  });

  const handleVerify = (lead: PlayerLead) => {
    const query = encodeURIComponent(`${lead.playerName || ""} ${lead.currentSchool || ""} transfer portal`);
    window.open(`https://www.google.com/search?q=${query}`, "_blank");
  };

  const handleDismiss = (lead: PlayerLead) => {
    updateMutation.mutate({ id: lead.id, updates: { leadStatus: "dismissed" } });
  };

  const leads = leadsData?.leads || [];
  const stats = statsData || { total: 0, highConfidence: 0, newLeads: 0, contacted: 0 };

  const isNewLead = (lead: PlayerLead) => {
    if (!lead.createdAt) return false;
    return isAfter(new Date(lead.createdAt), subDays(new Date(), 3));
  };

  const getConfidenceColor = (score: number | null) => {
    if (!score) return "bg-gray-100";
    if (score >= 80) return "bg-green-100 border-green-300";
    if (score >= 60) return "bg-yellow-50 border-yellow-200";
    return "bg-gray-50";
  };

  const getStatusColor = (status: string | null) => {
    switch (status) {
      case "new": return "bg-blue-100 text-blue-800";
      case "contacted": return "bg-purple-100 text-purple-800";
      case "qualified": return "bg-green-100 text-green-800";
      case "converted": return "bg-emerald-100 text-emerald-800";
      case "dismissed": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900" data-testid="heading-leads">Player Leads</h2>
          <p className="text-gray-600">Prospects identified from Twitter and social media signals</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card data-testid="stat-total">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-sm text-gray-500">Total Leads</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-high-confidence">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.highConfidence}</p>
                <p className="text-sm text-gray-500">High Confidence</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-new">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Clock className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.newLeads}</p>
                <p className="text-sm text-gray-500">Pending Action</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-contacted">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.contacted}</p>
                <p className="text-sm text-gray-500">Contacted</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <PlayerCards />

      <Card>
        <CardHeader>
          <CardTitle>All Leads</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading leads...</div>
          ) : leads.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No leads found yet.</p>
              <p className="text-sm">Leads will appear here when detected from Twitter signals.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="leads-table">
                <thead>
                  <tr className="border-b text-left text-sm text-gray-500">
                    <th className="pb-3 font-medium">Player</th>
                    <th className="pb-3 font-medium">Signal</th>
                    <th className="pb-3 font-medium">Confidence</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => {
                    const isLowConfidence = (lead.confidenceScore || 0) < 50;
                    const isDismissed = lead.leadStatus === "dismissed";
                    return (
                    <tr
                      key={lead.id}
                      className={`border-b hover:bg-gray-50 transition-colors ${getConfidenceColor(lead.confidenceScore)} ${isDismissed ? "opacity-40" : isLowConfidence ? "opacity-50" : ""}`}
                      data-testid={`lead-row-${lead.id}`}
                    >
                      <td className="py-4">
                        <div className="flex items-center gap-2">
                          <div>
                            <div className="font-medium flex items-center gap-2">
                              {cleanLeadText(lead.playerName)}
                              {isNewLead(lead) && (
                                <Badge className="bg-amber-500 text-white text-[10px] px-1.5 py-0">
                                  <Sparkles className="h-3 w-3 mr-0.5" />
                                  NEW
                                </Badge>
                              )}
                            </div>
                            <div className="text-sm text-gray-500">
                              {cleanLeadText(lead.twitterHandle, "") && `@${cleanLeadText(lead.twitterHandle, "")}`}
                              {cleanLeadText(lead.position, "") && ` · ${cleanLeadText(lead.position, "")}`}
                              {cleanLeadText(lead.currentSchool, "") && ` · ${cleanLeadText(lead.currentSchool, "")}`}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 max-w-xs">
                        <p className="text-sm text-gray-700 line-clamp-2">{lead.tweetText || "No signal text"}</p>
                        {lead.postedAt && (
                          <p className="text-xs text-gray-400 mt-1">
                            {format(new Date(lead.postedAt), "MMM d, yyyy")}
                          </p>
                        )}
                      </td>
                      <td className="py-4">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                              (lead.confidenceScore || 0) >= 80
                                ? "bg-green-500 text-white"
                                : (lead.confidenceScore || 0) >= 60
                                ? "bg-yellow-400 text-gray-900"
                                : "bg-gray-200 text-gray-700"
                            }`}
                          >
                            {lead.confidenceScore || 0}
                          </div>
                        </div>
                      </td>
                      <td className="py-4">
                        <Select
                          value={lead.leadStatus || "new"}
                          onValueChange={(value) =>
                            updateMutation.mutate({ id: lead.id, updates: { leadStatus: value } })
                          }
                        >
                          <SelectTrigger className="w-32" data-testid={`status-select-${lead.id}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="new">New</SelectItem>
                            <SelectItem value="contacted">Contacted</SelectItem>
                            <SelectItem value="qualified">Qualified</SelectItem>
                            <SelectItem value="converted">Converted</SelectItem>
                            <SelectItem value="dismissed">Dismissed</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="py-4">
                        <div className="flex items-center gap-1">
                          {lead.tweetUrl && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => window.open(lead.tweetUrl!, "_blank")}
                              data-testid={`open-tweet-${lead.id}`}
                              title="Open Tweet"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleVerify(lead)}
                            data-testid={`verify-${lead.id}`}
                            title="Search Google"
                          >
                            <Search className="h-4 w-4" />
                          </Button>
                          {lead.leadStatus !== "dismissed" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDismiss(lead)}
                              data-testid={`dismiss-${lead.id}`}
                              title="Dismiss"
                              className="text-gray-500 hover:text-gray-700"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          )}
                          {(lead.leadStatus === "new" || lead.leadStatus === "qualified") && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setConvertModal(lead)}
                              data-testid={`convert-${lead.id}`}
                              title="Convert to User"
                              className="text-[#2D6A4F] hover:text-[#1B4332] hover:bg-green-50"
                            >
                              <UserPlus className="h-4 w-4" />
                            </Button>
                          )}
                          {lead.leadStatus === "qualified" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setAssignModal(lead)}
                              data-testid={`assign-${lead.id}`}
                              title="Assign to User"
                              className="text-blue-600 hover:text-blue-800"
                            >
                              <UserCheck className="h-4 w-4" />
                            </Button>
                          )}
                          {lead.leadStatus === "converted" && (
                            <Badge className="bg-green-100 text-green-800">Converted</Badge>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => deleteMutation.mutate(lead.id)}
                            data-testid={`delete-${lead.id}`}
                            title="Delete permanently"
                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {convertModal && (
        <ConvertLeadModal
          lead={convertModal}
          onClose={() => setConvertModal(null)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/admin/leads"] });
            queryClient.invalidateQueries({ queryKey: ["/api/admin/leads/stats"] });
            setConvertModal(null);
          }}
        />
      )}

      {assignModal && (
        <AssignLeadModal
          lead={assignModal}
          onClose={() => setAssignModal(null)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/admin/leads"] });
            queryClient.invalidateQueries({ queryKey: ["/api/admin/leads/stats"] });
            setAssignModal(null);
          }}
        />
      )}
    </div>
  );
}

function ConvertLeadModal({ lead, onClose, onSuccess }: { lead: PlayerLead; onClose: () => void; onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleConvert = async () => {
    if (!email) {
      toast({ title: "Error", description: "Email is required", variant: "destructive" });
      return;
    }
    
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/leads/${lead.id}/convert`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email, 
          temporaryPassword: password || 'Welcome123!' 
        })
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to convert');
      }
      
      toast({ title: "Success", description: `Created account for ${lead.playerName}` });
      onSuccess();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convert Lead to User</DialogTitle>
          <DialogDescription>
            Create a user account for {cleanLeadText(lead.playerName)}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="p-3 bg-muted rounded-lg text-sm space-y-1">
            <p><strong>Player:</strong> {cleanLeadText(lead.playerName)}</p>
            <p><strong>Position:</strong> {cleanLeadText(lead.position)}</p>
            <p><strong>School:</strong> {cleanLeadText(lead.currentSchool)}</p>
            <p><strong>Twitter:</strong> @{cleanLeadText(lead.twitterHandle, "Unknown")}</p>
            <p><strong>Confidence:</strong> {lead.confidenceScore || 0}%</p>
          </div>
          
          <div>
            <Label>Email Address *</Label>
            <Input 
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="player@email.com"
              data-testid="convert-email-input"
            />
          </div>
          
          <div>
            <Label>Temporary Password</Label>
            <Input 
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Welcome123! (default)"
              data-testid="convert-password-input"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Leave blank for default password
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>Cancel</Button>
          <Button onClick={handleConvert} disabled={!email || isLoading} data-testid="convert-submit">
            {isLoading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Create Account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AssignLeadModal({ lead, onClose, onSuccess }: { lead: PlayerLead; onClose: () => void; onSuccess: () => void }) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const { data: usersData } = useQuery<{ id: string; firstName: string; lastName: string; email: string }[]>({
    queryKey: ["/api/admin/users-list"],
    queryFn: async () => {
      const res = await fetch("/api/admin/users", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    },
  });

  const handleAssign = async () => {
    if (!selectedUserId) {
      toast({ title: "Error", description: "Please select a user", variant: "destructive" });
      return;
    }
    
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/leads/${lead.id}/assign`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ existingUserId: selectedUserId })
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to assign');
      }
      
      toast({ title: "Success", description: `Assigned ${lead.playerName} to existing user` });
      onSuccess();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const users = usersData || [];

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign Lead to Existing User</DialogTitle>
          <DialogDescription>
            Link {cleanLeadText(lead.playerName)} to an existing user account
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="p-3 bg-muted rounded-lg text-sm">
            <p><strong>Player:</strong> {cleanLeadText(lead.playerName)}</p>
            <p><strong>Position:</strong> {cleanLeadText(lead.position)}</p>
            <p><strong>School:</strong> {cleanLeadText(lead.currentSchool)}</p>
          </div>
          
          <div>
            <Label>Select User</Label>
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger data-testid="assign-user-select">
                <SelectValue placeholder="Choose a user..." />
              </SelectTrigger>
              <SelectContent>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.firstName} {user.lastName} ({user.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              The lead's profile data will fill in any empty fields on the user's profile.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleAssign} disabled={!selectedUserId || isLoading} data-testid="assign-submit">
            {isLoading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Assign to User
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
