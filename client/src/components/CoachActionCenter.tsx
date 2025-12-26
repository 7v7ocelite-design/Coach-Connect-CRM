import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { formatDistanceToNow } from "date-fns";
import {
  Mail,
  MessageSquare,
  Phone,
  Star,
  StickyNote,
  Send,
  Loader2,
  CheckCircle,
  Clock,
  Hash,
} from "lucide-react";

interface Coach {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  twitter?: string | null;
  phone?: string | null;
  schoolName?: string | null;
  positionTitle?: string | null;
}

interface CoachActionCenterProps {
  coach: Coach;
  size?: "sm" | "default";
  showStats?: boolean;
  onInteraction?: () => void;
}

const XIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

export default function CoachActionCenter({
  coach,
  size = "default",
  showStats = true,
  onInteraction,
}: CoachActionCenterProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = (user as any)?.isAdmin;

  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [showTweetDialog, setShowTweetDialog] = useState(false);
  const [showNoteDialog, setShowNoteDialog] = useState(false);
  const [noteText, setNoteText] = useState("");

  const schoolName = coach.schoolName || "your program";
  const coachName = `${coach.firstName} ${coach.lastName}`;

  const [emailSubject, setEmailSubject] = useState(
    `Transfer Portal Inquiry - ${schoolName} Football`
  );
  const [emailBody, setEmailBody] = useState(
    `Hello Coach ${coach.lastName},\n\n` +
      `My name is [Your Name] and I am a [Position] currently at [Your School]. ` +
      `I am entering the transfer portal and am very interested in the program at ${schoolName}.\n\n` +
      `I would love the opportunity to discuss how I can contribute to your team.\n\n` +
      `Thank you for your time,\n[Your Name]`
  );

  const twitterHandle = coach.twitter?.replace("@", "") || "";
  const [tweetText, setTweetText] = useState(
    `@${twitterHandle} Hello Coach! Interested in ${schoolName} football. Would love to connect!`
  );

  const { data: interactionData } = useQuery({
    queryKey: ["/api/coach-interactions", coach.id],
    queryFn: async () => {
      const res = await fetch(`/api/coach-interactions/${coach.id}`, {
        credentials: "include",
      });
      return res.json();
    },
    enabled: !!user && !!coach.id,
  });

  const { data: starredData } = useQuery({
    queryKey: ["/api/starred-coaches"],
    queryFn: async () => {
      const res = await fetch("/api/starred-coaches", { credentials: "include" });
      return res.json();
    },
    enabled: !!user,
  });

  const isStarred = starredData?.starredCoachIds?.includes(coach.id) || false;
  const lastContact = interactionData?.lastContact;
  const interactionCount = interactionData?.interactionCount || 0;

  const logInteractionMutation = useMutation({
    mutationFn: async (data: { actionType: string; notes?: string }) => {
      const res = await fetch("/api/coach-interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          coachId: coach.id,
          actionType: data.actionType,
          notes: data.notes,
        }),
      });
      if (!res.ok) throw new Error("Failed to log interaction");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coach-interactions", coach.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/my-interactions"] });
      onInteraction?.();
    },
  });

  const starMutation = useMutation({
    mutationFn: async (star: boolean) => {
      const res = await fetch(`/api/starred-coaches/${coach.id}`, {
        method: star ? "POST" : "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update star");
      return res.json();
    },
    onSuccess: (_, star) => {
      queryClient.invalidateQueries({ queryKey: ["/api/starred-coaches"] });
      toast({
        title: star ? "Coach Starred" : "Star Removed",
        description: star
          ? `${coachName} is now a priority contact`
          : `${coachName} removed from priorities`,
      });
    },
  });

  const handleEmail = () => {
    const subject = encodeURIComponent(emailSubject);
    const body = encodeURIComponent(emailBody);
    window.open(`mailto:${coach.email}?subject=${subject}&body=${body}`);
    logInteractionMutation.mutate({ actionType: "email", notes: `Sent email: ${emailSubject}` });
    setShowEmailDialog(false);
    toast({ title: "Email Opened", description: `Compose email to ${coachName}` });
  };

  const handleTweet = () => {
    const text = encodeURIComponent(tweetText);
    window.open(`https://twitter.com/intent/tweet?text=${text}`, "_blank");
    logInteractionMutation.mutate({ actionType: "tweet", notes: tweetText });
    setShowTweetDialog(false);
    toast({ title: "Tweet Intent Opened", description: `Tweet to ${twitterHandle}` });
  };

  const handleText = () => {
    if (coach.phone) {
      const cleanPhone = coach.phone.replace(/\D/g, "");
      window.open(`sms:${cleanPhone}`);
      logInteractionMutation.mutate({ actionType: "text", notes: `Sent text to ${coach.phone}` });
      toast({ title: "Text Message", description: `Opening SMS to ${coachName}` });
    }
  };

  const handleAddNote = () => {
    if (noteText.trim()) {
      logInteractionMutation.mutate({ actionType: "note", notes: noteText });
      setNoteText("");
      setShowNoteDialog(false);
      toast({ title: "Note Added", description: `Note saved for ${coachName}` });
    }
  };

  const handleStar = () => {
    starMutation.mutate(!isStarred);
  };

  const iconSize = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  const buttonSize = size === "sm" ? "h-7 w-7" : "h-8 w-8";

  return (
    <>
      <div className="flex flex-col gap-2">
        {showStats && (lastContact || interactionCount > 0) && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {lastContact && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Last: {formatDistanceToNow(new Date(lastContact), { addSuffix: true })}
              </span>
            )}
            {interactionCount > 0 && (
              <Badge variant="secondary" className="text-xs px-1.5 py-0">
                <Hash className="h-3 w-3 mr-0.5" />
                {interactionCount} contacts
              </Badge>
            )}
          </div>
        )}

        <TooltipProvider>
          <div className="flex gap-1">
            {coach.email && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className={`${buttonSize} text-blue-600 hover:bg-blue-50`}
                    onClick={() => setShowEmailDialog(true)}
                    data-testid={`button-action-email-${coach.id}`}
                  >
                    <Mail className={iconSize} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Send Email</TooltipContent>
              </Tooltip>
            )}

            {coach.twitter && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className={`${buttonSize} text-sky-500 hover:bg-sky-50`}
                    onClick={() => setShowTweetDialog(true)}
                    data-testid={`button-action-tweet-${coach.id}`}
                  >
                    <XIcon className={iconSize} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Send Tweet</TooltipContent>
              </Tooltip>
            )}

            {(isAdmin || coach.phone) && coach.phone && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className={`${buttonSize} text-green-600 hover:bg-green-50`}
                    onClick={handleText}
                    data-testid={`button-action-text-${coach.id}`}
                  >
                    <MessageSquare className={iconSize} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Send Text</TooltipContent>
              </Tooltip>
            )}

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  className={`${buttonSize} text-amber-600 hover:bg-amber-50`}
                  onClick={() => setShowNoteDialog(true)}
                  data-testid={`button-action-note-${coach.id}`}
                >
                  <StickyNote className={iconSize} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Add Note</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  className={`${buttonSize} ${
                    isStarred
                      ? "text-yellow-500 bg-yellow-50"
                      : "text-gray-400 hover:text-yellow-500 hover:bg-yellow-50"
                  }`}
                  onClick={handleStar}
                  disabled={starMutation.isPending}
                  data-testid={`button-action-star-${coach.id}`}
                >
                  <Star className={`${iconSize} ${isStarred ? "fill-current" : ""}`} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{isStarred ? "Remove from Priorities" : "Mark as Priority"}</TooltipContent>
            </Tooltip>
          </div>
        </TooltipProvider>
      </div>

      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-blue-600" />
              Email {coachName}
            </DialogTitle>
            <DialogDescription>Edit your message before sending to {coach.email}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Subject</Label>
              <Input value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} data-testid="input-action-email-subject" />
            </div>
            <div>
              <Label>Message</Label>
              <Textarea value={emailBody} onChange={(e) => setEmailBody(e.target.value)} rows={8} data-testid="input-action-email-body" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEmailDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleEmail} className="bg-blue-600 hover:bg-blue-700">
              <Send className="h-4 w-4 mr-2" />
              Open Email
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showTweetDialog} onOpenChange={setShowTweetDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XIcon className="h-5 w-5 text-sky-500" />
              Tweet to @{twitterHandle}
            </DialogTitle>
            <DialogDescription>Edit your tweet before posting</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              value={tweetText}
              onChange={(e) => setTweetText(e.target.value)}
              rows={4}
              maxLength={280}
              data-testid="input-action-tweet-text"
            />
            <div className="text-xs text-muted-foreground text-right">{tweetText.length}/280</div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTweetDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleTweet} className="bg-sky-500 hover:bg-sky-600">
              <Send className="h-4 w-4 mr-2" />
              Open Twitter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showNoteDialog} onOpenChange={setShowNoteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <StickyNote className="h-5 w-5 text-amber-600" />
              Add Note for {coachName}
            </DialogTitle>
            <DialogDescription>Record notes about this coach for future reference</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="e.g., Spoke on phone, interested in WR transfers..."
              rows={4}
              data-testid="input-action-note-text"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNoteDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddNote}
              disabled={!noteText.trim() || logInteractionMutation.isPending}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {logInteractionMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle className="h-4 w-4 mr-2" />
              )}
              Save Note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
