import { useState } from "react";
import { useRoute, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  Crown,
  Mail,
  Phone,
  Twitter,
  User,
  Shield,
  Clock,
  MessageSquare,
  FileText,
  CheckCircle,
  XCircle,
  Loader2,
  Send,
  PhoneCall,
  Eye,
  EyeOff,
  Trash2,
  Plus,
  Search,
  UserPlus
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BOARD_STATUSES = ["Researching", "Target", "Contacted", "Responded", "Committed"];
const NOTE_TYPES = [
  { value: "general", label: "General" },
  { value: "coaching_advice", label: "Coaching Advice" },
  { value: "scouting", label: "Scouting" },
  { value: "gm_intel", label: "GM Intel" },
];

const ACTION_COLORS: Record<string, string> = {
  email_sent: "bg-blue-100 text-blue-800 border-blue-200",
  call_made: "bg-green-100 text-green-800 border-green-200",
  dm_sent: "bg-purple-100 text-purple-800 border-purple-200",
  subscription_override: "bg-yellow-100 text-yellow-800 border-yellow-200",
  coach_added: "bg-emerald-100 text-emerald-800 border-emerald-200",
  coach_removed: "bg-red-100 text-red-800 border-red-200",
  status_updated: "bg-gray-100 text-gray-800 border-gray-200",
};

export default function AdminUserDetail() {
  const [, params] = useRoute("/admin/users/:id");
  const userId = params?.id;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [callModalOpen, setCallModalOpen] = useState(false);
  const [addCoachModalOpen, setAddCoachModalOpen] = useState(false);
  const [selectedCoach, setSelectedCoach] = useState<any>(null);
  const [emailForm, setEmailForm] = useState({ to: "", subject: "", body: "" });
  const [callForm, setCallForm] = useState({ duration: "", outcome: "completed", notes: "" });
  const [noteForm, setNoteForm] = useState({ content: "", noteType: "general", isVisibleToUser: false });
  const [coachSearch, setCoachSearch] = useState("");
  const [selectedCoachToAdd, setSelectedCoachToAdd] = useState<any>(null);

  // Fetch user details with board
  const { data: userData, isLoading: userLoading } = useQuery({
    queryKey: ["admin-user-detail", userId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/users/${userId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch user");
      return res.json();
    },
    enabled: !!userId,
  });

  // Fetch user notes
  const { data: notes, isLoading: notesLoading } = useQuery({
    queryKey: ["admin-user-notes", userId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/users/${userId}/notes`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch notes");
      return res.json();
    },
    enabled: !!userId,
  });

  // Fetch action history
  const { data: actions, isLoading: actionsLoading } = useQuery({
    queryKey: ["admin-user-actions", userId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/users/${userId}/actions`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch actions");
      return res.json();
    },
    enabled: !!userId,
  });

  // Search coaches for add modal
  const { data: searchResults, isLoading: searchLoading } = useQuery({
    queryKey: ["coach-search", coachSearch],
    queryFn: async () => {
      if (!coachSearch || coachSearch.length < 2) return [];
      const res = await fetch(`/api/coaches?search=${encodeURIComponent(coachSearch)}&limit=10`, { credentials: "include" });
      if (!res.ok) return [];
      const data = await res.json();
      return data.coaches || data || [];
    },
    enabled: coachSearch.length >= 2,
  });

  // Add coach to board mutation
  const addCoachMutation = useMutation({
    mutationFn: async (coachId: number) => {
      const res = await fetch(`/api/admin/users/${userId}/board`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ coachId, status: "Researching" }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || err.error || "Failed to add coach");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-actions", userId] });
      setAddCoachModalOpen(false);
      setCoachSearch("");
      setSelectedCoachToAdd(null);
      toast({ title: "Coach added to board" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Remove coach from board mutation
  const removeCoachMutation = useMutation({
    mutationFn: async (boardId: number) => {
      const res = await fetch(`/api/admin/users/${userId}/board/${boardId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to remove coach");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-actions", userId] });
      toast({ title: "Coach removed from board" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Update board status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ boardId, status }: { boardId: number; status: string }) => {
      const res = await fetch(`/api/admin/users/${userId}/board/${boardId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update status");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
      toast({ title: "Status updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Add note mutation
  const addNoteMutation = useMutation({
    mutationFn: async (data: typeof noteForm) => {
      const res = await fetch(`/api/admin/users/${userId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to add note");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-user-notes", userId] });
      setNoteForm({ content: "", noteType: "general", isVisibleToUser: false });
      toast({ title: "Note added" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Delete note mutation
  const deleteNoteMutation = useMutation({
    mutationFn: async (noteId: number) => {
      const res = await fetch(`/api/admin/users/${userId}/notes/${noteId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete note");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-user-notes", userId] });
      toast({ title: "Note deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Log email mutation
  const logEmailMutation = useMutation({
    mutationFn: async (data: { coachId: number; coachEmail: string; coachName: string; subject: string; body: string }) => {
      const res = await fetch(`/api/admin/users/${userId}/email-coach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to log email");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-actions", userId] });
      setEmailModalOpen(false);
      setEmailForm({ to: "", subject: "", body: "" });
      toast({ title: "Email logged successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Log call mutation
  const logCallMutation = useMutation({
    mutationFn: async (data: { coachId: number; coachName: string; coachPhone?: string; duration: string; outcome: string; notes: string }) => {
      const res = await fetch(`/api/admin/users/${userId}/log-call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to log call");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-actions", userId] });
      setCallModalOpen(false);
      setCallForm({ duration: "", outcome: "completed", notes: "" });
      toast({ title: "Call logged successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Grant/Revoke subscription mutation
  const subscriptionMutation = useMutation({
    mutationFn: async (grant: boolean) => {
      const res = await fetch(`/api/admin/users/${userId}/subscription`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: grant ? "active" : "inactive",
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update subscription");
      }
      return res.json();
    },
    onSuccess: (_, grant) => {
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-actions", userId] });
      toast({ title: grant ? "Pro access granted" : "Pro access revoked" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const openEmailModal = (coach: any) => {
    setSelectedCoach(coach);
    const userName = user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Player';
    const position = user?.position || 'Student-Athlete';
    setEmailForm({
      to: coach.email || "",
      subject: `${userName} - ${position} Inquiry`,
      body: ""
    });
    setEmailModalOpen(true);
  };

  const openCallModal = (coach: any) => {
    setSelectedCoach(coach);
    setCallForm({ duration: "", outcome: "completed", notes: "" });
    setCallModalOpen(true);
  };

  if (userLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const user = userData?.user;
  const board = userData?.board || [];
  const isPremium = user?.subscriptionStatus === "active";

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {/* Header */}
      <div className="mb-6">
        <Link href="/admin/users">
          <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back">
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Users
          </Button>
        </Link>

        <Card data-testid="user-header">
          <CardContent className="pt-6">
            <div className="flex justify-between items-start">
              <div className="flex gap-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center text-white text-2xl font-bold">
                  {user?.firstName?.[0] || user?.email?.[0]?.toUpperCase() || "U"}
                </div>
                <div>
                  <h1 className="text-2xl font-bold flex items-center gap-2">
                    {user?.firstName && user?.lastName
                      ? `${user.firstName} ${user.lastName}`
                      : user?.email || "Unknown User"}
                    {isPremium && (
                      <Badge className="bg-gradient-to-r from-amber-500 to-yellow-500 text-white">
                        <Crown className="h-3 w-3 mr-1" /> PRO
                      </Badge>
                    )}
                  </h1>
                  <p className="text-muted-foreground">{user?.email}</p>
                  <div className="flex gap-4 mt-2 text-sm">
                    {user?.position && (
                      <span className="flex items-center gap-1">
                        <User className="h-4 w-4" /> {user.position}
                      </span>
                    )}
                    {user?.gpa && (
                      <span className="flex items-center gap-1">
                        <Shield className="h-4 w-4" /> GPA: {user.gpa}
                      </span>
                    )}
                    {user?.eligibilityYears && (
                      <span>{user.eligibilityYears} years eligibility</span>
                    )}
                    {user?.levelOfPlay && (
                      <Badge variant="outline">{user.levelOfPlay}</Badge>
                    )}
                  </div>
                  {user?.twitterHandle && (
                    <a
                      href={`https://twitter.com/${user.twitterHandle}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-500 hover:underline flex items-center gap-1 mt-1 text-sm"
                      data-testid="link-twitter"
                    >
                      <Twitter className="h-4 w-4" /> @{user.twitterHandle}
                    </a>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                {isPremium ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => subscriptionMutation.mutate(false)}
                    disabled={subscriptionMutation.isPending}
                    data-testid="button-revoke-pro"
                  >
                    <XCircle className="h-4 w-4 mr-1" /> Revoke Pro
                  </Button>
                ) : (
                  <Button
                    className="bg-gradient-to-r from-amber-500 to-yellow-500 text-white"
                    size="sm"
                    onClick={() => subscriptionMutation.mutate(true)}
                    disabled={subscriptionMutation.isPending}
                    data-testid="button-grant-pro"
                  >
                    <Crown className="h-4 w-4 mr-1" /> Grant Pro
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content: Board (2/3) + Notes (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: User's Board */}
        <div className="lg:col-span-2 space-y-4">
          <Card data-testid="user-board">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" /> Saved Coaches ({board.length})
              </CardTitle>
              <Button
                size="sm"
                onClick={() => setAddCoachModalOpen(true)}
                data-testid="button-add-coach"
              >
                <Plus className="h-4 w-4 mr-1" /> Add Coach
              </Button>
            </CardHeader>
            <CardContent>
              {board.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No saved coaches yet</p>
              ) : (
                <div className="space-y-3">
                  {board.map((item: any) => (
                    <div
                      key={item.id}
                      className="border rounded-lg p-4 flex justify-between items-center hover:bg-gray-50"
                      data-testid={`board-item-${item.id}`}
                    >
                      <div className="flex-1">
                        <div className="font-medium">
                          {item.coach?.firstName} {item.coach?.lastName}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {item.coach?.positionTitle} • {item.coach?.schoolName}
                        </div>
                        {item.coach?.email && (
                          <div className="text-xs text-muted-foreground mt-1">{item.coach.email}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Select
                          value={item.status || "Researching"}
                          onValueChange={(value) => updateStatusMutation.mutate({ boardId: item.id, status: value })}
                        >
                          <SelectTrigger className="w-[140px]" data-testid={`select-status-${item.id}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {BOARD_STATUSES.map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          size="icon"
                          variant="outline"
                          onClick={() => openEmailModal(item.coach)}
                          data-testid={`button-email-${item.id}`}
                        >
                          <Mail className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          onClick={() => openCallModal(item.coach)}
                          data-testid={`button-call-${item.id}`}
                        >
                          <Phone className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          onClick={() => removeCoachMutation.mutate(item.id)}
                          disabled={removeCoachMutation.isPending}
                          data-testid={`button-remove-${item.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Action History */}
          <Card data-testid="action-history">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" /> Action History
              </CardTitle>
            </CardHeader>
            <CardContent>
              {actionsLoading ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : actions?.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">No actions recorded yet</p>
              ) : (
                <ScrollArea className="h-[300px]">
                  <div className="space-y-2">
                    {actions?.map((action: any) => (
                      <div
                        key={action.id}
                        className={`border rounded-lg p-3 ${ACTION_COLORS[action.actionType] || "bg-gray-50"}`}
                        data-testid={`action-${action.id}`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <Badge variant="outline" className="mb-1">
                              {action.actionType.replace(/_/g, " ")}
                            </Badge>
                            {action.metadata && (
                              <p className="text-sm mt-1">
                                {action.metadata.subject && <span>Subject: {action.metadata.subject}</span>}
                                {action.metadata.coachName && <span>Coach: {action.metadata.coachName}</span>}
                                {action.metadata.outcome && <span>Outcome: {action.metadata.outcome}</span>}
                              </p>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {new Date(action.createdAt).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Admin Notes Panel */}
        <div className="space-y-4">
          <Card data-testid="notes-panel">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" /> Admin Notes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add Note Form */}
              <div className="space-y-3 border-b pb-4">
                <Textarea
                  placeholder="Add a note..."
                  value={noteForm.content}
                  onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                  className="min-h-[80px]"
                  data-testid="input-note-content"
                />
                <div className="flex gap-2">
                  <Select
                    value={noteForm.noteType}
                    onValueChange={(value) => setNoteForm({ ...noteForm, noteType: value })}
                  >
                    <SelectTrigger className="flex-1" data-testid="select-note-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {NOTE_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="visible"
                      checked={noteForm.isVisibleToUser}
                      onCheckedChange={(checked) =>
                        setNoteForm({ ...noteForm, isVisibleToUser: checked as boolean })
                      }
                      data-testid="checkbox-visible"
                    />
                    <Label htmlFor="visible" className="text-sm flex items-center gap-1">
                      {noteForm.isVisibleToUser ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      Visible to user
                    </Label>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => addNoteMutation.mutate(noteForm)}
                    disabled={!noteForm.content.trim() || addNoteMutation.isPending}
                    data-testid="button-add-note"
                  >
                    <Send className="h-4 w-4 mr-1" /> Save
                  </Button>
                </div>
              </div>

              {/* Notes List */}
              {notesLoading ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3">
                    {notes?.length === 0 ? (
                      <p className="text-muted-foreground text-center py-4">No notes yet</p>
                    ) : (
                      notes?.map((note: any) => (
                        <div
                          key={note.id}
                          className="border rounded-lg p-3 bg-white"
                          data-testid={`note-${note.id}`}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex gap-2">
                              <Badge variant="outline" className="text-xs">
                                {note.noteType?.replace(/_/g, " ") || "general"}
                              </Badge>
                              {note.isVisibleToUser && (
                                <Badge variant="secondary" className="text-xs">
                                  <Eye className="h-3 w-3 mr-1" /> Visible
                                </Badge>
                              )}
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6"
                              onClick={() => deleteNoteMutation.mutate(note.id)}
                              data-testid={`button-delete-note-${note.id}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                          <p className="text-sm">{note.content}</p>
                          <p className="text-xs text-muted-foreground mt-2">
                            {new Date(note.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Email Modal */}
      <Dialog open={emailModalOpen} onOpenChange={setEmailModalOpen}>
        <DialogContent data-testid="email-modal">
          <DialogHeader>
            <DialogTitle>Log Email to Coach</DialogTitle>
            <DialogDescription>
              Record an email sent to {selectedCoach?.firstName} {selectedCoach?.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>To</Label>
              <Input
                value={emailForm.to}
                onChange={(e) => setEmailForm({ ...emailForm, to: e.target.value })}
                placeholder="coach@school.edu"
                data-testid="input-email-to"
              />
            </div>
            <div>
              <Label>Subject</Label>
              <Input
                value={emailForm.subject}
                onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })}
                placeholder="Email subject"
                data-testid="input-email-subject"
              />
            </div>
            <div>
              <Label>Body</Label>
              <Textarea
                value={emailForm.body}
                onChange={(e) => setEmailForm({ ...emailForm, body: e.target.value })}
                placeholder="Email content..."
                className="min-h-[100px]"
                data-testid="input-email-body"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                logEmailMutation.mutate({
                  coachId: selectedCoach?.id,
                  coachEmail: selectedCoach?.email || emailForm.to,
                  coachName: `${selectedCoach?.firstName || ''} ${selectedCoach?.lastName || ''}`.trim() || 'Unknown Coach',
                  subject: emailForm.subject,
                  body: emailForm.body,
                })
              }
              disabled={logEmailMutation.isPending || !emailForm.to}
              data-testid="button-send-email"
            >
              <Mail className="h-4 w-4 mr-2" /> Log Email
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Call Modal */}
      <Dialog open={callModalOpen} onOpenChange={setCallModalOpen}>
        <DialogContent data-testid="call-modal">
          <DialogHeader>
            <DialogTitle>Log Call with Coach</DialogTitle>
            <DialogDescription>
              Record a call with {selectedCoach?.firstName} {selectedCoach?.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Duration</Label>
              <Input
                value={callForm.duration}
                onChange={(e) => setCallForm({ ...callForm, duration: e.target.value })}
                placeholder="e.g., 15 minutes"
                data-testid="input-call-duration"
              />
            </div>
            <div>
              <Label>Outcome</Label>
              <Select
                value={callForm.outcome}
                onValueChange={(value) => setCallForm({ ...callForm, outcome: value })}
              >
                <SelectTrigger data-testid="select-call-outcome">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="no_answer">No Answer</SelectItem>
                  <SelectItem value="left_voicemail">Left Voicemail</SelectItem>
                  <SelectItem value="callback_scheduled">Callback Scheduled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea
                value={callForm.notes}
                onChange={(e) => setCallForm({ ...callForm, notes: e.target.value })}
                placeholder="Call notes..."
                className="min-h-[100px]"
                data-testid="input-call-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCallModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                logCallMutation.mutate({
                  coachId: selectedCoach?.id,
                  coachName: `${selectedCoach?.firstName || ''} ${selectedCoach?.lastName || ''}`.trim() || 'Unknown Coach',
                  coachPhone: selectedCoach?.phone || undefined,
                  duration: callForm.duration,
                  outcome: callForm.outcome,
                  notes: callForm.notes,
                })
              }
              disabled={logCallMutation.isPending}
              data-testid="button-log-call"
            >
              <PhoneCall className="h-4 w-4 mr-2" /> Log Call
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Coach Modal */}
      <Dialog open={addCoachModalOpen} onOpenChange={setAddCoachModalOpen}>
        <DialogContent className="max-w-lg" data-testid="add-coach-modal">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" /> Add Coach to Board
            </DialogTitle>
            <DialogDescription>
              Search for a coach to add to this user's recruiting board
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={coachSearch}
                onChange={(e) => setCoachSearch(e.target.value)}
                placeholder="Search by name, school, or position..."
                className="pl-10"
                data-testid="input-coach-search"
              />
            </div>
            
            {searchLoading && (
              <div className="flex justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            )}

            {coachSearch.length >= 2 && !searchLoading && (
              <ScrollArea className="h-[300px] border rounded-lg">
                {searchResults?.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No coaches found</p>
                ) : (
                  <div className="p-2 space-y-2">
                    {searchResults?.map((coach: any) => (
                      <div
                        key={coach.id}
                        className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                          selectedCoachToAdd?.id === coach.id
                            ? "bg-green-50 border-green-300"
                            : "hover:bg-gray-50"
                        }`}
                        onClick={() => setSelectedCoachToAdd(coach)}
                        data-testid={`coach-option-${coach.id}`}
                      >
                        <div className="font-medium">
                          {coach.firstName} {coach.lastName}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {coach.positionTitle} • {coach.schoolName}
                        </div>
                        {coach.email && (
                          <div className="text-xs text-muted-foreground">{coach.email}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            )}

            {coachSearch.length < 2 && (
              <p className="text-muted-foreground text-center py-4 text-sm">
                Type at least 2 characters to search
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setAddCoachModalOpen(false);
                setCoachSearch("");
                setSelectedCoachToAdd(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => selectedCoachToAdd && addCoachMutation.mutate(selectedCoachToAdd.id)}
              disabled={!selectedCoachToAdd || addCoachMutation.isPending}
              data-testid="button-confirm-add-coach"
            >
              {addCoachMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Add to Board
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
