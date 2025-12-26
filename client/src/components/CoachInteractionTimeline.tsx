import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Mail,
  MessageSquare,
  StickyNote,
  Star,
  Phone,
  Eye,
  Clock,
} from "lucide-react";

interface Coach {
  id: string;
  firstName: string;
  lastName: string;
}

interface CoachInteractionTimelineProps {
  coach: Coach;
  maxHeight?: string;
}

const XIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const actionConfig: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  email: {
    icon: <Mail className="h-4 w-4" />,
    label: "Sent Email",
    color: "bg-blue-100 text-blue-700 border-blue-200",
  },
  tweet: {
    icon: <XIcon className="h-4 w-4" />,
    label: "Tweeted",
    color: "bg-sky-100 text-sky-700 border-sky-200",
  },
  text: {
    icon: <MessageSquare className="h-4 w-4" />,
    label: "Sent Text",
    color: "bg-green-100 text-green-700 border-green-200",
  },
  note: {
    icon: <StickyNote className="h-4 w-4" />,
    label: "Added Note",
    color: "bg-amber-100 text-amber-700 border-amber-200",
  },
  call: {
    icon: <Phone className="h-4 w-4" />,
    label: "Called",
    color: "bg-purple-100 text-purple-700 border-purple-200",
  },
  view: {
    icon: <Eye className="h-4 w-4" />,
    label: "Viewed",
    color: "bg-gray-100 text-gray-700 border-gray-200",
  },
  star: {
    icon: <Star className="h-4 w-4" />,
    label: "Starred",
    color: "bg-yellow-100 text-yellow-700 border-yellow-200",
  },
};

export default function CoachInteractionTimeline({
  coach,
  maxHeight = "300px",
}: CoachInteractionTimelineProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/coach-interactions", coach.id],
    queryFn: async () => {
      const res = await fetch(`/api/coach-interactions/${coach.id}`, {
        credentials: "include",
      });
      return res.json();
    },
    enabled: !!coach.id,
  });

  const interactions = data?.interactions || [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-4 text-muted-foreground">
        <Clock className="h-4 w-4 animate-pulse mr-2" />
        Loading history...
      </div>
    );
  }

  if (interactions.length === 0) {
    return (
      <div className="text-center py-6 text-muted-foreground">
        <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No contact history yet</p>
        <p className="text-xs">Your interactions with {coach.firstName} will appear here</p>
      </div>
    );
  }

  return (
    <ScrollArea style={{ maxHeight }} className="pr-4">
      <div className="relative">
        <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />
        
        <div className="space-y-4">
          {interactions.map((interaction: any, index: number) => {
            const config = actionConfig[interaction.actionType] || actionConfig.view;
            const date = new Date(interaction.contactedAt);
            
            return (
              <div key={interaction.id || index} className="relative pl-10">
                <div
                  className={`absolute left-2 w-5 h-5 rounded-full flex items-center justify-center border ${config.color}`}
                >
                  {config.icon}
                </div>
                
                <div className="bg-card border rounded-lg p-3 shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <Badge variant="outline" className="text-xs">
                      {config.label}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {format(date, "MMM d, yyyy 'at' h:mm a")}
                    </span>
                  </div>
                  
                  {interaction.notes && (
                    <p className="text-sm text-foreground mt-2">{interaction.notes}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ScrollArea>
  );
}
