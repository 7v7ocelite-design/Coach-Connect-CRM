import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { 
  Phone, MessageSquare, Mail, Twitter, Linkedin, Users, 
  TrendingUp, Clock, ThumbsUp, Plus, Calendar, CheckCircle,
  AlertCircle, Search
} from "lucide-react";
import { format, formatDistanceToNow, isPast } from "date-fns";

interface OutreachInteraction {
  id: string;
  coachId: string;
  interactionType: string | null;
  direction: string | null;
  status: string | null;
  coachReaction: string | null;
  notes: string | null;
  followUpDate: string | null;
  duration: number | null;
  createdAt: string | null;
  coachName: string | null;
  coachSchool: string | null;
  coachPosition: string | null;
}

interface FollowUp {
  id: string;
  coachId: string;
  interactionType: string | null;
  notes: string | null;
  followUpDate: string | null;
  coachReaction: string | null;
  coachName: string | null;
  coachSchool: string | null;
  coachPosition: string | null;
}

interface Stats {
  thisWeek: number;
  pendingFollowups: number;
  positiveReactions: number;
  coachesThisMonth: number;
}

interface Coach {
  id: string;
  firstName: string;
  lastName: string;
  schoolName: string | null;
  positionTitle: string | null;
}

const INTERACTION_TYPES = [
  { value: "phone_call", label: "Phone Call", icon: Phone },
  { value: "text_message", label: "Text Message", icon: MessageSquare },
  { value: "email", label: "Email", icon: Mail },
  { value: "twitter_dm", label: "Twitter DM", icon: Twitter },
  { value: "twitter_mention", label: "Twitter Mention", icon: Twitter },
  { value: "linkedin", label: "LinkedIn", icon: Linkedin },
  { value: "in_person", label: "In Person", icon: Users },
];

const REACTIONS = [
  { value: "positive", label: "Positive", color: "bg-green-100 text-green-800" },
  { value: "interested", label: "Interested", color: "bg-emerald-100 text-emerald-800" },
  { value: "neutral", label: "Neutral", color: "bg-gray-100 text-gray-800" },
  { value: "requested_info", label: "Requested Info", color: "bg-blue-100 text-blue-800" },
  { value: "will_call_back", label: "Will Call Back", color: "bg-purple-100 text-purple-800" },
  { value: "not_interested", label: "Not Interested", color: "bg-orange-100 text-orange-800" },
  { value: "negative", label: "Negative", color: "bg-red-100 text-red-800" },
];

const STATUSES = [
  { value: "completed", label: "Completed" },
  { value: "no_answer", label: "No Answer" },
  { value: "left_voicemail", label: "Left Voicemail" },
  { value: "scheduled", label: "Scheduled" },
  { value: "follow_up_needed", label: "Follow-up Needed" },
];

export default function AdminOutreach() {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCoach, setSelectedCoach] = useState<Coach | null>(null);
  const [formData, setFormData] = useState({
    interactionType: "phone_call",
    direction: "outbound",
    status: "completed",
    coachReaction: "",
    notes: "",
    followUpDate: "",
    duration: "",
  });

  const { data: statsData } = useQuery<Stats>({
    queryKey: ["/api/admin/outreach/stats"],
    queryFn: async () => {
      const res = await fetch("/api/admin/outreach/stats", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
  });

  const { data: interactionsData, isLoading } = useQuery<{ interactions: OutreachInteraction[] }>({
    queryKey: ["/api/admin/outreach"],
    queryFn: async () => {
      const res = await fetch("/api/admin/outreach", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch interactions");
      return res.json();
    },
  });

  const { data: followUpsData } = useQuery<{ followUps: FollowUp[] }>({
    queryKey: ["/api/admin/outreach/follow-ups"],
    queryFn: async () => {
      const res = await fetch("/api/admin/outreach/follow-ups", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch follow-ups");
      return res.json();
    },
  });

  const { data: reactionsData } = useQuery<{ reactions: Record<string, OutreachInteraction[]>; total: number }>({
    queryKey: ["/api/admin/outreach/reactions"],
    queryFn: async () => {
      const res = await fetch("/api/admin/outreach/reactions", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch reactions");
      return res.json();
    },
  });

  const { data: coachesData } = useQuery<{ coaches: Coach[] }>({
    queryKey: ["/api/coaches", searchQuery],
    queryFn: async () => {
      const res = await fetch(`/api/coaches?search=${encodeURIComponent(searchQuery)}&limit=20`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch coaches");
      return res.json();
    },
    enabled: searchQuery.length > 1,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch("/api/admin/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create interaction");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/outreach"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/outreach/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/outreach/follow-ups"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/outreach/reactions"] });
      setIsDialogOpen(false);
      resetForm();
    },
  });

  const resetForm = () => {
    setSelectedCoach(null);
    setSearchQuery("");
    setFormData({
      interactionType: "phone_call",
      direction: "outbound",
      status: "completed",
      coachReaction: "",
      notes: "",
      followUpDate: "",
      duration: "",
    });
  };

  const handleSubmit = () => {
    if (!selectedCoach) return;
    createMutation.mutate({
      coachId: selectedCoach.id,
      ...formData,
      duration: formData.duration ? parseInt(formData.duration) : null,
      followUpDate: formData.followUpDate || null,
      coachReaction: formData.coachReaction || null,
    });
  };

  const stats = statsData || { thisWeek: 0, pendingFollowups: 0, positiveReactions: 0, coachesThisMonth: 0 };
  const interactions = interactionsData?.interactions || [];
  const followUps = followUpsData?.followUps || [];
  const reactions = reactionsData?.reactions || {};
  const coaches = coachesData?.coaches || [];

  const getInteractionIcon = (type: string | null) => {
    const found = INTERACTION_TYPES.find(t => t.value === type);
    return found ? found.icon : Phone;
  };

  const getReactionBadge = (reaction: string | null) => {
    const found = REACTIONS.find(r => r.value === reaction);
    return found ? found : { label: reaction || "Unknown", color: "bg-gray-100 text-gray-800" };
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900" data-testid="heading-outreach">Coach Outreach</h2>
          <p className="text-gray-600">Track your business development outreach to coaches</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="btn-log-interaction">
              <Plus className="h-4 w-4 mr-2" /> Log Interaction
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Log New Interaction</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label>Search Coach</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search by name or school..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                    data-testid="input-coach-search"
                  />
                </div>
                {coaches.length > 0 && !selectedCoach && (
                  <div className="mt-2 border rounded-lg max-h-40 overflow-auto">
                    {coaches.map((coach) => (
                      <button
                        key={coach.id}
                        onClick={() => {
                          setSelectedCoach(coach);
                          setSearchQuery("");
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-gray-50 border-b last:border-0"
                        data-testid={`coach-option-${coach.id}`}
                      >
                        <div className="font-medium">{coach.firstName} {coach.lastName}</div>
                        <div className="text-sm text-gray-500">{coach.positionTitle} - {coach.schoolName}</div>
                      </button>
                    ))}
                  </div>
                )}
                {selectedCoach && (
                  <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between">
                    <div>
                      <div className="font-medium">{selectedCoach.firstName} {selectedCoach.lastName}</div>
                      <div className="text-sm text-gray-600">{selectedCoach.positionTitle} - {selectedCoach.schoolName}</div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedCoach(null)}>Change</Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Interaction Type</Label>
                  <Select value={formData.interactionType} onValueChange={(v) => setFormData({ ...formData, interactionType: v })}>
                    <SelectTrigger data-testid="select-interaction-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INTERACTION_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Direction</Label>
                  <Select value={formData.direction} onValueChange={(v) => setFormData({ ...formData, direction: v })}>
                    <SelectTrigger data-testid="select-direction">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="outbound">Outbound</SelectItem>
                      <SelectItem value="inbound">Inbound</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Status</Label>
                  <Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v })}>
                    <SelectTrigger data-testid="select-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Coach Reaction</Label>
                  <Select value={formData.coachReaction} onValueChange={(v) => setFormData({ ...formData, coachReaction: v })}>
                    <SelectTrigger data-testid="select-reaction">
                      <SelectValue placeholder="Select reaction..." />
                    </SelectTrigger>
                    <SelectContent>
                      {REACTIONS.map((r) => (
                        <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Duration (minutes)</Label>
                  <Input
                    type="number"
                    placeholder="e.g., 15"
                    value={formData.duration}
                    onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                    data-testid="input-duration"
                  />
                </div>
                <div>
                  <Label>Follow-up Date</Label>
                  <Input
                    type="date"
                    value={formData.followUpDate}
                    onChange={(e) => setFormData({ ...formData, followUpDate: e.target.value })}
                    data-testid="input-followup-date"
                  />
                </div>
              </div>

              <div>
                <Label>Notes</Label>
                <Textarea
                  placeholder="What was discussed? Any action items?"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                  data-testid="input-notes"
                />
              </div>

              <Button 
                onClick={handleSubmit} 
                disabled={!selectedCoach || createMutation.isPending}
                className="w-full"
                data-testid="btn-submit-interaction"
              >
                {createMutation.isPending ? "Saving..." : "Log Interaction"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card data-testid="stat-this-week">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <TrendingUp className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.thisWeek}</p>
                <p className="text-sm text-gray-500">This Week</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-pending">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Clock className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.pendingFollowups}</p>
                <p className="text-sm text-gray-500">Pending Follow-ups</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-positive">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <ThumbsUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.positiveReactions}</p>
                <p className="text-sm text-gray-500">Positive Reactions</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-coaches-month">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Users className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.coachesThisMonth}</p>
                <p className="text-sm text-gray-500">Coaches This Month</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="history" className="w-full">
        <TabsList className="grid w-full grid-cols-3 h-10">
          <TabsTrigger value="history" data-testid="tab-history">Interaction History</TabsTrigger>
          <TabsTrigger value="followups" data-testid="tab-followups" className="relative">
            Follow-ups
            {followUps.length > 0 && (
              <span className="ml-2 bg-amber-500 text-white text-[10px] font-bold rounded-full h-4 min-w-[16px] inline-flex items-center justify-center px-1">
                {followUps.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="reactions" data-testid="tab-reactions">Reactions Dashboard</TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              {isLoading ? (
                <div className="text-center py-8 text-gray-500">Loading interactions...</div>
              ) : interactions.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <Phone className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No interactions logged yet.</p>
                  <p className="text-sm">Click "Log Interaction" to get started.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {interactions.map((interaction) => {
                    const Icon = getInteractionIcon(interaction.interactionType);
                    const reactionBadge = getReactionBadge(interaction.coachReaction);
                    return (
                      <div
                        key={interaction.id}
                        className="flex items-start gap-4 p-4 border rounded-lg hover:bg-gray-50"
                        data-testid={`interaction-${interaction.id}`}
                      >
                        <div className="p-2 bg-gray-100 rounded-lg">
                          <Icon className="h-5 w-5 text-gray-600" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium">{interaction.coachName || "Unknown Coach"}</span>
                            <span className="text-gray-400">·</span>
                            <span className="text-sm text-gray-600">{interaction.coachSchool}</span>
                            {interaction.coachReaction && (
                              <Badge className={reactionBadge.color}>{reactionBadge.label}</Badge>
                            )}
                            {interaction.direction === "inbound" && (
                              <Badge variant="outline">Inbound</Badge>
                            )}
                          </div>
                          {interaction.notes && (
                            <p className="text-sm text-gray-600 mt-1">{interaction.notes}</p>
                          )}
                          <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                            <span>{INTERACTION_TYPES.find(t => t.value === interaction.interactionType)?.label || interaction.interactionType}</span>
                            {interaction.duration && <span>{interaction.duration} min</span>}
                            {interaction.createdAt && (
                              <span>{formatDistanceToNow(new Date(interaction.createdAt), { addSuffix: true })}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="followups" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-amber-500" />
                Coaches Needing Follow-up
              </CardTitle>
            </CardHeader>
            <CardContent>
              {followUps.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <CheckCircle className="h-12 w-12 mx-auto mb-4 text-green-500 opacity-50" />
                  <p>All caught up! No pending follow-ups.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {followUps.map((fu) => (
                    <div
                      key={fu.id}
                      className={`p-4 border rounded-lg ${isPast(new Date(fu.followUpDate!)) ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50"}`}
                      data-testid={`followup-${fu.id}`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium">{fu.coachName || "Unknown Coach"}</div>
                          <div className="text-sm text-gray-600">{fu.coachPosition} - {fu.coachSchool}</div>
                        </div>
                        <div className="text-right">
                          <div className={`text-sm font-medium ${isPast(new Date(fu.followUpDate!)) ? "text-red-600" : "text-amber-600"}`}>
                            <Calendar className="h-4 w-4 inline mr-1" />
                            {format(new Date(fu.followUpDate!), "MMM d, yyyy")}
                          </div>
                          {isPast(new Date(fu.followUpDate!)) && (
                            <Badge variant="destructive" className="mt-1">Overdue</Badge>
                          )}
                        </div>
                      </div>
                      {fu.notes && (
                        <p className="text-sm text-gray-600 mt-2 border-t pt-2">{fu.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reactions" className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {REACTIONS.map((reaction) => {
              const items = reactions[reaction.value] || [];
              return (
                <Card key={reaction.value} data-testid={`reaction-card-${reaction.value}`}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg flex items-center justify-between">
                      <span>{reaction.label}</span>
                      <Badge className={reaction.color}>{items.length}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {items.length === 0 ? (
                      <p className="text-sm text-gray-400">No coaches yet</p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-auto">
                        {items.slice(0, 5).map((item) => (
                          <div key={item.id} className="text-sm border-b pb-2 last:border-0">
                            <div className="font-medium">{item.coachName}</div>
                            <div className="text-gray-500">{item.coachSchool}</div>
                          </div>
                        ))}
                        {items.length > 5 && (
                          <p className="text-xs text-gray-400">+{items.length - 5} more</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
