import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { 
  Phone, 
  Mail, 
  MessageSquare, 
  Twitter,
  Plus,
  RefreshCw,
  Trash2,
  Clock,
  Users,
  CheckCircle,
  AlertCircle,
  Star,
  Filter,
  Search,
  Heart
} from "lucide-react";
import { format } from "date-fns";

interface AdminBoardCoach {
  id: string;
  coachId: string;
  status: string;
  priority: string;
  notes: string | null;
  addedAt: string;
  lastContactAt: string | null;
  nextFollowupAt: string | null;
  followupNote: string | null;
  coach: {
    id: string;
    name: string;
    schoolName: string;
    positionTitle: string;
    phone: string | null;
    email: string | null;
    twitter: string | null;
  };
}

interface ContactLog {
  id: string;
  contactType: string;
  result: string | null;
  notes: string | null;
  contactedAt: string;
}

const STATUS_OPTIONS = [
  { value: "to_contact", label: "To Contact", icon: Clock },
  { value: "to_call", label: "To Call", icon: Phone },
  { value: "to_email", label: "To Email", icon: Mail },
  { value: "to_text", label: "To Text", icon: MessageSquare },
  { value: "to_tweet", label: "To Tweet", icon: Twitter },
  { value: "contacted", label: "Contacted", icon: CheckCircle },
  { value: "follow_up", label: "Follow Up", icon: AlertCircle },
  { value: "no_response", label: "No Response", icon: AlertCircle },
  { value: "connected", label: "Connected", icon: Users },
];

const PRIORITY_OPTIONS = [
  { value: "high", label: "High", color: "text-red-500" },
  { value: "medium", label: "Medium", color: "text-amber-500" },
  { value: "low", label: "Low", color: "text-green-500" },
];

export function AdminBoard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState<string>("all");
  const [selectedCoach, setSelectedCoach] = useState<AdminBoardCoach | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logData, setLogData] = useState({ contactType: "call", result: "", notes: "" });
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["/api/saved-coaches"],
    queryFn: async () => {
      const res = await fetch("/api/saved-coaches", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch saved coaches");
      return res.json();
    },
  });

  const { data: contactLogs } = useQuery({
    queryKey: ["/api/admin/board", selectedCoach?.coachId, "contacts"],
    queryFn: async () => {
      if (!selectedCoach) return { logs: [] };
      const res = await fetch(`/api/admin/board/${selectedCoach.coachId}/contacts`);
      if (!res.ok) throw new Error("Failed to fetch logs");
      return res.json();
    },
    enabled: !!selectedCoach,
  });

  const { data: searchResults } = useQuery({
    queryKey: ["/api/coaches", "search", searchQuery],
    queryFn: async () => {
      if (!searchQuery || searchQuery.length < 2) return { coaches: [] };
      const res = await fetch(`/api/coaches?search=${encodeURIComponent(searchQuery)}&limit=10`);
      if (!res.ok) throw new Error("Failed to search coaches");
      return res.json();
    },
    enabled: searchQuery.length >= 2 && showAddModal,
  });

  const addToBoard = useMutation({
    mutationFn: async (coachId: string) => {
      const res = await fetch("/api/admin/board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coachId, status: "to_contact", priority: "medium" }),
      });
      if (!res.ok) throw new Error("Failed to add to board");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Coach Added", description: "Coach added to your board" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/board"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add coach", variant: "destructive" });
    },
  });

  const boardCoachIds = new Set((data?.coaches || []).map((c: AdminBoardCoach) => c.coachId));

  const updateMutation = useMutation({
    mutationFn: async ({ coachId, data }: { coachId: string; data: any }) => {
      const res = await fetch(`/api/admin/board/${coachId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/board"] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (coachId: string) => {
      const res = await fetch(`/api/admin/board/${coachId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove");
      return res.json();
    },
    onSuccess: () => {
      setSelectedCoach(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/board"] });
    },
  });

  const logContactMutation = useMutation({
    mutationFn: async ({ coachId, data }: { coachId: string; data: any }) => {
      const res = await fetch(`/api/admin/board/${coachId}/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to log contact");
      return res.json();
    },
    onSuccess: () => {
      setLogModalOpen(false);
      setLogData({ contactType: "call", result: "", notes: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/board"] });
    },
  });

  const coaches: AdminBoardCoach[] = data?.coaches || [];
  
  const filteredCoaches = filter === "all" 
    ? coaches 
    : coaches.filter(c => c.status === filter);

  const stats = {
    total: coaches.length,
    toCall: coaches.filter(c => c.status === "to_call").length,
    toEmail: coaches.filter(c => c.status === "to_email").length,
    contacted: coaches.filter(c => ["contacted", "connected"].includes(c.status)).length,
  };

  const getStatusBadge = (status: string) => {
    const option = STATUS_OPTIONS.find(s => s.value === status);
    if (!option) return null;
    const Icon = option.icon;
    return (
      <Badge variant="outline" className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {option.label}
      </Badge>
    );
  };

  const getPriorityBadge = (priority: string) => {
    const option = PRIORITY_OPTIONS.find(p => p.value === priority);
    if (!option) return null;
    return (
      <Badge variant="secondary" className={option.color}>
        <Star className="h-3 w-3 mr-1" />
        {option.label}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <RefreshCw className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading board...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-sm text-muted-foreground">On Board</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-amber-500">{stats.toCall}</div>
            <p className="text-sm text-muted-foreground">To Call</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-blue-500">{stats.toEmail}</div>
            <p className="text-sm text-muted-foreground">To Email</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-green-500">{stats.contacted}</div>
            <p className="text-sm text-muted-foreground">Contacted</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Admin Board</CardTitle>
              <CardDescription>Track your coach outreach and manage contacts</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-40">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Coaches</SelectItem>
                  {STATUS_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button size="sm" onClick={() => setShowAddModal(true)} data-testid="btn-add-coach-to-board">
                <Plus className="h-4 w-4 mr-1" />
                Add Coach
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredCoaches.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No coaches on your board yet.</p>
              <p className="text-sm mb-4">Click "Add Coach" above to search and add coaches to your board.</p>
              <Button onClick={() => setShowAddModal(true)} data-testid="btn-add-coach-empty">
                <Plus className="h-4 w-4 mr-1" />
                Add Your First Coach
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCoaches.map((item) => (
                <Card 
                  key={item.id} 
                  className={`cursor-pointer transition-colors hover:border-primary ${selectedCoach?.id === item.id ? 'border-primary' : ''}`}
                  onClick={() => setSelectedCoach(item)}
                  data-testid={`board-coach-${item.coachId}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-semibold">{item.coach?.name}</h4>
                          {getPriorityBadge(item.priority)}
                          {getStatusBadge(item.status)}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {item.coach?.schoolName} • {item.coach?.positionTitle}
                        </p>
                        {item.lastContactAt && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Last contact: {format(new Date(item.lastContactAt), "MMM d, yyyy")}
                          </p>
                        )}
                      </div>
                      
                      <div className="flex gap-1">
                        {item.coach?.phone && (
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCoach(item);
                              setLogData({ contactType: "call", result: "", notes: "" });
                              setLogModalOpen(true);
                            }}
                          >
                            <Phone className="h-4 w-4" />
                          </Button>
                        )}
                        {item.coach?.email && (
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.location.href = `mailto:${item.coach.email}`;
                            }}
                          >
                            <Mail className="h-4 w-4" />
                          </Button>
                        )}
                        {item.coach?.twitter && (
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(`https://twitter.com/${item.coach.twitter?.replace('@', '')}`, '_blank');
                            }}
                          >
                            <Twitter className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    
                    {item.notes && (
                      <p className="text-sm mt-2 text-muted-foreground bg-muted p-2 rounded">
                        {item.notes}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedCoach && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Coach Details</CardTitle>
              <Button 
                variant="destructive" 
                size="sm"
                onClick={() => removeMutation.mutate(selectedCoach.coachId)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Remove from Board
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Status</Label>
                <Select 
                  value={selectedCoach.status} 
                  onValueChange={(value) => {
                    updateMutation.mutate({ 
                      coachId: selectedCoach.coachId, 
                      data: { status: value } 
                    });
                    setSelectedCoach({ ...selectedCoach, status: value });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Priority</Label>
                <Select 
                  value={selectedCoach.priority} 
                  onValueChange={(value) => {
                    updateMutation.mutate({ 
                      coachId: selectedCoach.coachId, 
                      data: { priority: value } 
                    });
                    setSelectedCoach({ ...selectedCoach, priority: value });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Notes</Label>
              <Textarea
                value={selectedCoach.notes || ""}
                onChange={(e) => setSelectedCoach({ ...selectedCoach, notes: e.target.value })}
                onBlur={() => {
                  updateMutation.mutate({ 
                    coachId: selectedCoach.coachId, 
                    data: { notes: selectedCoach.notes } 
                  });
                }}
                placeholder="Add notes about this coach..."
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Activity Log</Label>
                <Button 
                  size="sm"
                  onClick={() => {
                    setLogData({ contactType: "call", result: "", notes: "" });
                    setLogModalOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Log Contact
                </Button>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(contactLogs?.logs || []).map((log: ContactLog) => (
                  <div key={log.id} className="text-sm p-2 bg-muted rounded flex items-start gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="capitalize">{log.contactType}</Badge>
                        {log.result && <span className="text-muted-foreground">• {log.result}</span>}
                      </div>
                      {log.notes && <p className="mt-1">{log.notes}</p>}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(log.contactedAt), "MMM d")}
                    </span>
                  </div>
                ))}
                {(!contactLogs?.logs || contactLogs.logs.length === 0) && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No contact history yet
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={logModalOpen} onOpenChange={setLogModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Contact</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Contact Type</Label>
              <Select value={logData.contactType} onValueChange={(v) => setLogData({ ...logData, contactType: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="call">Call</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="text">Text</SelectItem>
                  <SelectItem value="tweet">Tweet</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Result</Label>
              <Select value={logData.result} onValueChange={(v) => setLogData({ ...logData, result: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select result" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="answered">Answered</SelectItem>
                  <SelectItem value="voicemail">Voicemail</SelectItem>
                  <SelectItem value="no_answer">No Answer</SelectItem>
                  <SelectItem value="busy">Busy</SelectItem>
                  <SelectItem value="sent">Sent</SelectItem>
                  <SelectItem value="delivered">Delivered</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea
                value={logData.notes}
                onChange={(e) => setLogData({ ...logData, notes: e.target.value })}
                placeholder="Add notes about the contact..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogModalOpen(false)}>Cancel</Button>
            <Button 
              onClick={() => {
                if (selectedCoach) {
                  logContactMutation.mutate({
                    coachId: selectedCoach.coachId,
                    data: logData,
                  });
                }
              }}
              disabled={logContactMutation.isPending}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Coach to Board</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search coaches by name or school..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-coach"
              />
            </div>
            
            <div className="max-h-80 overflow-y-auto space-y-2">
              {searchQuery.length < 2 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Type at least 2 characters to search
                </p>
              ) : searchResults?.coaches?.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No coaches found
                </p>
              ) : (
                searchResults?.coaches?.map((coach: any) => {
                  const isOnBoard = boardCoachIds.has(coach.id);
                  return (
                    <div 
                      key={coach.id} 
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"
                      data-testid={`search-result-${coach.id}`}
                    >
                      <div>
                        <p className="font-medium">
                          {coach.firstName} {coach.lastName}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {coach.schoolName} • {coach.positionTitle || 'Staff'}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={isOnBoard ? "secondary" : "default"}
                        disabled={isOnBoard || addToBoard.isPending}
                        onClick={() => addToBoard.mutate(coach.id)}
                        data-testid={`btn-add-${coach.id}`}
                      >
                        {isOnBoard ? (
                          <>
                            <CheckCircle className="h-4 w-4 mr-1" />
                            On Board
                          </>
                        ) : (
                          <>
                            <Heart className="h-4 w-4 mr-1" />
                            Add
                          </>
                        )}
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAddModal(false); setSearchQuery(""); }}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AdminBoard;
