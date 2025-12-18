import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DndContext, DragEndEvent, DragOverEvent, closestCenter, PointerSensor, useSensor, useSensors, useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Mail, StickyNote, RefreshCw, GripVertical, Users } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

type SavedCoachWithDetails = {
  id: string;
  userId: string;
  coachId: string;
  priority: string;
  status: string;
  notes: string | null;
  savedAt: string;
  coach: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    schoolName: string | null;
    positionTitle: string | null;
    divisionLevel: string | null;
    state: string | null;
    socialMedia: string | null;
  };
};

const PRIORITY_COLUMNS = [
  { id: "dream", title: "Dream Schools", color: "bg-purple-500" },
  { id: "target", title: "Target Schools", color: "bg-blue-500" },
  { id: "safety", title: "Safety Schools", color: "bg-green-500" },
];

const STATUS_OPTIONS = [
  { value: "researching", label: "Researching", color: "bg-gray-500" },
  { value: "contacted", label: "Contacted", color: "bg-yellow-500" },
  { value: "responded", label: "Responded", color: "bg-blue-500" },
  { value: "meeting", label: "Meeting", color: "bg-green-500" },
];

function getStatusColor(status: string) {
  const statusOption = STATUS_OPTIONS.find(s => s.value === status);
  return statusOption?.color || "bg-gray-500";
}

function getStatusLabel(status: string) {
  const statusOption = STATUS_OPTIONS.find(s => s.value === status);
  return statusOption?.label || status;
}

function SortableCoachCard({ 
  coach, 
  onStatusChange, 
  onNoteClick, 
  onEmailClick,
  hasSubscription
}: { 
  coach: SavedCoachWithDetails;
  onStatusChange: (id: string, status: string) => void;
  onNoteClick: (coach: SavedCoachWithDetails) => void;
  onEmailClick: (email: string) => void;
  hasSubscription: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: coach.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} data-testid={`board-card-${coach.id}`}>
      <Card className="bg-white shadow-sm hover:shadow-md transition-shadow">
        <CardContent className="p-4">
          <div className="flex items-start gap-2">
            <div {...attributes} {...listeners} className="cursor-grab pt-1 text-gray-400 hover:text-gray-600">
              <GripVertical className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-gray-900 truncate" data-testid={`board-coach-name-${coach.id}`}>
                {coach.coach?.firstName} {coach.coach?.lastName}
              </h4>
              <p className="text-sm text-gray-600 truncate">{coach.coach?.schoolName || "Unknown School"}</p>
              <p className="text-xs text-gray-500 truncate">{coach.coach?.positionTitle || "Position"}</p>
              
              <div className="mt-3 flex items-center gap-2">
                <Select 
                  value={coach.status} 
                  onValueChange={(value) => onStatusChange(coach.id, value)}
                >
                  <SelectTrigger className="h-7 text-xs w-28" data-testid={`status-select-${coach.id}`}>
                    <Badge className={`${getStatusColor(coach.status)} text-white text-xs px-1.5 py-0`}>
                      {getStatusLabel(coach.status)}
                    </Badge>
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map(status => (
                      <SelectItem key={status.value} value={status.value}>
                        <Badge className={`${status.color} text-white text-xs`}>{status.label}</Badge>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="mt-3 flex items-center gap-1">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-7 w-7"
                  onClick={() => onNoteClick(coach)}
                  title="Add Note"
                  data-testid={`button-note-${coach.id}`}
                >
                  <StickyNote className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-7 w-7"
                  onClick={() => hasSubscription && coach.coach?.email && onEmailClick(coach.coach.email)}
                  disabled={!hasSubscription || !coach.coach?.email}
                  title={hasSubscription ? "Send Email" : "Subscription required"}
                  data-testid={`button-email-${coach.id}`}
                >
                  <Mail className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function PriorityColumn({ 
  column, 
  coaches, 
  onStatusChange, 
  onNoteClick, 
  onEmailClick,
  hasSubscription 
}: { 
  column: typeof PRIORITY_COLUMNS[0];
  coaches: SavedCoachWithDetails[];
  onStatusChange: (id: string, status: string) => void;
  onNoteClick: (coach: SavedCoachWithDetails) => void;
  onEmailClick: (email: string) => void;
  hasSubscription: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${column.id}`,
    data: { type: "column", columnId: column.id },
  });

  return (
    <div className="flex-1 min-w-[300px]" data-testid={`column-${column.id}`}>
      <div 
        ref={setNodeRef}
        className={`bg-gray-50 rounded-lg p-4 h-full min-h-[400px] transition-colors ${isOver ? 'bg-gray-100 ring-2 ring-primary/50' : ''}`}
      >
        <div className="flex items-center gap-2 mb-4">
          <div className={`w-3 h-3 rounded-full ${column.color}`} />
          <h3 className="font-semibold text-gray-900">{column.title}</h3>
          <Badge variant="secondary" className="ml-auto">{coaches.length}</Badge>
        </div>
        
        <SortableContext items={coaches.map(c => c.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-3">
            {coaches.map(coach => (
              <SortableCoachCard
                key={coach.id}
                coach={coach}
                onStatusChange={onStatusChange}
                onNoteClick={onNoteClick}
                onEmailClick={onEmailClick}
                hasSubscription={hasSubscription}
              />
            ))}
          </div>
        </SortableContext>

        {coaches.length === 0 && (
          <div className="text-center py-8 text-gray-400 text-sm">
            Drag coaches here
          </div>
        )}
      </div>
    </div>
  );
}

export default function RecruitingBoard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [noteModal, setNoteModal] = useState<SavedCoachWithDetails | null>(null);
  const [noteText, setNoteText] = useState("");
  
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const { data: user } = useQuery({
    queryKey: ["/api/me"],
    queryFn: async () => {
      const res = await fetch("/api/me", { credentials: "include" });
      return res.json();
    },
  });

  const { data: savedCoaches = [], isLoading } = useQuery<SavedCoachWithDetails[]>({
    queryKey: ["/api/saved-coaches"],
    queryFn: async () => {
      const res = await fetch("/api/saved-coaches", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user?.user,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: { priority?: string; status?: string; notes?: string } }) => {
      const res = await fetch(`/api/saved-coaches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(updates),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/saved-coaches"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update coach", variant: "destructive" });
    },
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeCoach = savedCoaches.find(c => c.id === active.id);
    if (!activeCoach) return;

    let targetColumnId: string | null = null;

    // Check if dropped on a column container
    if (typeof over.id === "string" && over.id.startsWith("column-")) {
      targetColumnId = over.id.replace("column-", "");
    } 
    // Check if dropped on another coach card
    else {
      const overCoach = savedCoaches.find(c => c.id === over.id);
      if (overCoach) {
        targetColumnId = overCoach.priority;
      }
    }

    // Also check the over.data for column info
    if (!targetColumnId && over.data?.current?.type === "column") {
      targetColumnId = over.data.current.columnId;
    }

    if (targetColumnId && activeCoach.priority !== targetColumnId) {
      updateMutation.mutate({ id: activeCoach.id, updates: { priority: targetColumnId } });
    }
  };

  const handleStatusChange = (id: string, status: string) => {
    updateMutation.mutate({ id, updates: { status } });
  };

  const handleNoteClick = (coach: SavedCoachWithDetails) => {
    setNoteModal(coach);
    setNoteText(coach.notes || "");
  };

  const handleSaveNote = () => {
    if (noteModal) {
      updateMutation.mutate({ id: noteModal.id, updates: { notes: noteText } });
      setNoteModal(null);
      setNoteText("");
      toast({ title: "Note saved" });
    }
  };

  const handleEmailClick = (email: string) => {
    window.location.href = `mailto:${email}`;
  };

  const hasSubscription = user?.hasActiveSubscription || false;
  const isLoggedIn = !!user?.user;

  const coachesByPriority = PRIORITY_COLUMNS.reduce((acc, col) => {
    acc[col.id] = savedCoaches.filter(c => c.priority === col.id);
    return acc;
  }, {} as Record<string, SavedCoachWithDetails[]>);

  if (!isLoggedIn) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
          <Users className="h-16 w-16 text-gray-300 mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Sign In Required</h2>
          <p className="text-gray-600 mb-6">Please sign in to access your recruiting board.</p>
          <Link href="/login">
            <Button data-testid="button-login">Sign In</Button>
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Recruiting Board</h1>
            <p className="text-gray-600 mt-1">Organize and track your target coaches</p>
          </div>
          <Button 
            variant="outline" 
            onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/saved-coaches"] })}
            data-testid="button-refresh"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
          </div>
        ) : savedCoaches.length === 0 ? (
          <Card className="bg-gray-50">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Users className="h-12 w-12 text-gray-300 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No coaches saved yet</h3>
              <p className="text-gray-600 mb-6">Browse the database to add coaches to your recruiting board.</p>
              <Link href="/database">
                <Button data-testid="button-browse-database">Browse Coach Database</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <div className="flex gap-4 overflow-x-auto pb-4">
              {PRIORITY_COLUMNS.map(column => (
                <PriorityColumn
                  key={column.id}
                  column={column}
                  coaches={coachesByPriority[column.id] || []}
                  onStatusChange={handleStatusChange}
                  onNoteClick={handleNoteClick}
                  onEmailClick={handleEmailClick}
                  hasSubscription={hasSubscription}
                />
              ))}
            </div>
          </DndContext>
        )}
      </motion.div>

      <Dialog open={!!noteModal} onOpenChange={() => setNoteModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Notes for {noteModal?.coach?.firstName} {noteModal?.coach?.lastName}
            </DialogTitle>
          </DialogHeader>
          <Textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add your notes about this coach..."
            rows={5}
            data-testid="input-notes"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNoteModal(null)}>Cancel</Button>
            <Button onClick={handleSaveNote} data-testid="button-save-note">Save Note</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
