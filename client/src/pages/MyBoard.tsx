import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { 
  Heart, 
  Phone, 
  Mail, 
  Twitter, 
  Trash2,
  Filter,
  RefreshCw,
  ArrowRight,
  GraduationCap
} from "lucide-react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";

function NotesEditor({ savedId, initialNotes, onSave }: { 
  savedId: string; 
  initialNotes: string | null; 
  onSave: (id: string, notes: string) => void;
}) {
  const [localNotes, setLocalNotes] = useState(initialNotes || "");
  
  useEffect(() => {
    setLocalNotes(initialNotes || "");
  }, [initialNotes]);
  
  return (
    <Textarea
      className="text-sm h-16"
      placeholder="Add notes about this coach..."
      value={localNotes}
      onChange={(e) => setLocalNotes(e.target.value)}
      onBlur={() => {
        if (localNotes !== (initialNotes || "")) {
          onSave(savedId, localNotes);
        }
      }}
    />
  );
}

interface SavedCoach {
  id: string;
  coachId: string;
  priority: string;
  status: string;
  notes: string | null;
  savedAt: string;
  coach: {
    id: string;
    name: string;
    schoolName: string;
    positionTitle: string;
    division: string;
    conference: string | null;
    phone: string | null;
    email: string | null;
    twitter: string | null;
  };
}

const PRIORITY_OPTIONS = [
  { value: "dream", label: "Dream School" },
  { value: "target", label: "Target" },
  { value: "backup", label: "Backup" },
];

const STATUS_OPTIONS = [
  { value: "researching", label: "Researching" },
  { value: "contacted", label: "Contacted" },
  { value: "responded", label: "Responded" },
  { value: "interviewing", label: "Interviewing" },
];

export default function MyBoard() {
  const queryClient = useQueryClient();
  const [divisionFilter, setDivisionFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("recent");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["/api/saved-coaches"],
    queryFn: async () => {
      const res = await fetch("/api/saved-coaches", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch saved coaches");
      return res.json();
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (coachId: string) => {
      const res = await fetch(`/api/saved-coaches/${coachId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to remove");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/saved-coaches"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await fetch(`/api/saved-coaches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/saved-coaches"] });
    },
  });

  const savedCoaches: SavedCoach[] = data?.savedCoaches || [];

  const filteredCoaches = savedCoaches
    .filter(sc => divisionFilter === "all" || sc.coach?.division === divisionFilter)
    .sort((a, b) => {
      if (sortBy === "recent") {
        return new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();
      } else if (sortBy === "school") {
        return (a.coach?.schoolName || "").localeCompare(b.coach?.schoolName || "");
      } else if (sortBy === "position") {
        return (a.coach?.positionTitle || "").localeCompare(b.coach?.positionTitle || "");
      }
      return 0;
    });

  const divisions = Array.from(new Set(savedCoaches.map(sc => sc.coach?.division).filter(Boolean)));

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Card>
            <CardContent className="py-12 text-center">
              <RefreshCw className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
              <p className="text-muted-foreground">Loading your board...</p>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-heading font-bold">My Board</h1>
            <p className="text-muted-foreground">
              {savedCoaches.length} coach{savedCoaches.length !== 1 ? "es" : ""} saved
            </p>
          </div>
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>

        {savedCoaches.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Heart className="h-16 w-16 text-muted-foreground mx-auto mb-6 opacity-50" />
              <h2 className="text-2xl font-heading font-bold mb-2">No Coaches Saved Yet</h2>
              <p className="text-muted-foreground mb-6">
                Save coaches you're interested in contacting to keep track of your recruiting outreach.
              </p>
              <Link href="/coaches">
                <Button>
                  <GraduationCap className="mr-2 h-4 w-4" />
                  Browse Coach Database
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex gap-4 mb-6">
              <Select value={divisionFilter} onValueChange={setDivisionFilter}>
                <SelectTrigger className="w-40">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Division" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Divisions</SelectItem>
                  {divisions.map(div => (
                    <SelectItem key={div} value={div!}>{div}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Recently Saved</SelectItem>
                  <SelectItem value="school">School A-Z</SelectItem>
                  <SelectItem value="position">Position</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <AnimatePresence>
              <div className="grid gap-4">
                {filteredCoaches.map((saved) => (
                  <motion.div
                    key={saved.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Card className="overflow-hidden" data-testid={`saved-coach-${saved.coachId}`}>
                      <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-semibold text-lg">{saved.coach?.name}</h3>
                              <Badge variant="outline">{saved.coach?.division}</Badge>
                            </div>
                            <p className="text-muted-foreground">
                              {saved.coach?.schoolName} • {saved.coach?.positionTitle}
                            </p>
                            {saved.coach?.conference && (
                              <p className="text-sm text-muted-foreground">{saved.coach.conference}</p>
                            )}

                            <div className="flex gap-2 mt-3">
                              <Select 
                                value={saved.priority} 
                                onValueChange={(v) => updateMutation.mutate({ id: saved.id, data: { priority: v } })}
                              >
                                <SelectTrigger className="w-32 h-8 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {PRIORITY_OPTIONS.map(opt => (
                                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>

                              <Select 
                                value={saved.status} 
                                onValueChange={(v) => updateMutation.mutate({ id: saved.id, data: { status: v } })}
                              >
                                <SelectTrigger className="w-32 h-8 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {STATUS_OPTIONS.map(opt => (
                                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          <div className="flex flex-col gap-2">
                            <div className="flex gap-1">
                              {saved.coach?.phone && (
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={() => window.location.href = `tel:${saved.coach.phone}`}
                                  data-testid={`btn-call-${saved.coachId}`}
                                >
                                  <Phone className="h-4 w-4" />
                                </Button>
                              )}
                              {saved.coach?.email && (
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={() => window.location.href = `mailto:${saved.coach.email}`}
                                  data-testid={`btn-email-${saved.coachId}`}
                                >
                                  <Mail className="h-4 w-4" />
                                </Button>
                              )}
                              {saved.coach?.twitter && (
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={() => window.open(`https://twitter.com/${saved.coach.twitter?.replace('@', '')}`, '_blank')}
                                  data-testid={`btn-twitter-${saved.coachId}`}
                                >
                                  <Twitter className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                            <Button 
                              size="sm" 
                              variant="ghost"
                              className="text-red-500 hover:text-red-600 hover:bg-red-50"
                              onClick={() => removeMutation.mutate(saved.coachId)}
                              data-testid={`btn-remove-${saved.coachId}`}
                            >
                              <Trash2 className="h-4 w-4 mr-1" />
                              Remove
                            </Button>
                          </div>
                        </div>

                        <div className="mt-3">
                          <NotesEditor
                            savedId={saved.id}
                            initialNotes={saved.notes}
                            onSave={(id, notes) => updateMutation.mutate({ id, data: { notes } })}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </AnimatePresence>
          </>
        )}
      </div>
    </Layout>
  );
}
