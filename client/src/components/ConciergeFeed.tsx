import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Phone, Mail, FileText, MessageSquare, Users, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface ConciergeNote {
  id: number;
  note: string;
  noteType: string;
  relatedCoachId: number | null;
  createdAt: string;
}

const noteTypeConfig: Record<string, { icon: React.ElementType; label: string }> = {
  call_log: { icon: Phone, label: "Call" },
  email_log: { icon: Mail, label: "Email" },
  coaching_advice: { icon: MessageSquare, label: "Advice" },
  gm_intel: { icon: Users, label: "GM Intel" },
  scouting: { icon: FileText, label: "Scouting" },
  general: { icon: FileText, label: "Note" },
  board_update: { icon: FileText, label: "Update" },
};

export default function ConciergeFeed() {
  const { data: notes, isLoading } = useQuery<ConciergeNote[]>({
    queryKey: ["/api/user/notes"],
    queryFn: async () => {
      const res = await fetch("/api/user/notes", { credentials: "include" });
      if (!res.ok) {
        if (res.status === 401) return [];
        throw new Error("Failed to fetch notes");
      }
      return res.json();
    },
  });

  const getIconAndLabel = (noteType: string) => {
    return noteTypeConfig[noteType] || noteTypeConfig.general;
  };

  return (
    <Card className="border-t-[3px] border-t-[#2D6A4F]" data-testid="concierge-feed">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#2D6A4F]/10 flex items-center justify-center">
            <Users className="h-4 w-4 text-[#2D6A4F]" />
          </div>
          Your Recruiting Team
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !notes || notes.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-[#2D6A4F]/10 flex items-center justify-center mx-auto mb-3">
              <Users className="h-6 w-6 text-[#2D6A4F]" />
            </div>
            <p className="text-sm font-medium">Your recruiting team is analyzing your profile.</p>
            <p className="text-xs mt-1">Updates will appear here.</p>
          </div>
        ) : (
          <div className="space-y-4 max-h-80 overflow-y-auto">
            {notes.map((note) => {
              const { icon: Icon, label } = getIconAndLabel(note.noteType);
              return (
                <div
                  key={note.id}
                  className="flex gap-3 pb-4 border-b border-border/50 last:border-0 last:pb-0"
                  data-testid={`concierge-note-${note.id}`}
                >
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 rounded-full bg-[#2D6A4F]/10 flex items-center justify-center">
                      <Icon className="h-4 w-4 text-[#2D6A4F]" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-medium text-[#2D6A4F] uppercase tracking-wide">
                        {label}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(note.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-sm text-foreground leading-relaxed">{note.note}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
