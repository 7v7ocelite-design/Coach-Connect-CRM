import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Mail, Phone, ExternalLink, Loader2, Send, CheckCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

interface Coach {
  firstName: string;
  lastName: string;
  email?: string | null;
  twitter?: string | null;
  phone?: string | null;
  schoolName?: string | null;
}

interface CoachContactButtonsProps {
  coach: Coach;
  size?: 'sm' | 'default';
  showLabels?: boolean;
}

export default function CoachContactButtons({ 
  coach, 
  size = 'default',
  showLabels = true 
}: CoachContactButtonsProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = (user as any)?.isAdmin;
  
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [showTweetDialog, setShowTweetDialog] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  
  const schoolName = coach.schoolName || 'your program';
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
  
  const twitterHandle = coach.twitter?.replace('@', '') || '';
  const [tweetText, setTweetText] = useState(
    `@${twitterHandle} Hello Coach! Interested in ${schoolName} football. Would love to connect!`
  );

  const { data: gmailStatus } = useQuery({
    queryKey: ['gmail-status'],
    queryFn: async () => {
      const res = await fetch('/api/gmail/status', { credentials: 'include' });
      return res.json();
    },
  });

  const gmailConnected = gmailStatus?.connected || false;

  const sendGmailMutation = useMutation({
    mutationFn: async (data: { to: string; subject: string; body: string }) => {
      const res = await fetch('/api/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to send email');
      return result;
    },
    onSuccess: () => {
      setEmailSent(true);
      toast({
        title: "Email Sent!",
        description: `Your message was sent to ${coach.email}`,
      });
      setTimeout(() => {
        setShowEmailDialog(false);
        setEmailSent(false);
      }, 2000);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to send",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSendEmail = () => {
    if (coach.email) {
      if (gmailConnected) {
        sendGmailMutation.mutate({
          to: coach.email,
          subject: emailSubject,
          body: emailBody,
        });
      } else {
        const subject = encodeURIComponent(emailSubject);
        const body = encodeURIComponent(emailBody);
        window.open(`mailto:${coach.email}?subject=${subject}&body=${body}`);
        setShowEmailDialog(false);
      }
    }
  };
  
  const handleSendTweet = () => {
    if (coach.twitter) {
      const text = encodeURIComponent(tweetText);
      window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
      setShowTweetDialog(false);
    }
  };
  
  const handleViewProfile = () => {
    if (coach.twitter) {
      const handle = coach.twitter.replace('@', '');
      window.open(`https://twitter.com/${handle}`, '_blank');
    }
  };
  
  const handleCall = () => {
    if (coach.phone) {
      window.open(`tel:${coach.phone}`);
    }
  };

  const buttonSize = size === 'sm' ? 'sm' : 'default';
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  const XIcon = () => (
    <svg className={iconSize} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );

  if (!showLabels) {
    return (
      <>
        <div className="flex gap-1">
          {coach.email && (
            <Button
              size="icon"
              variant="ghost"
              className={`${size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'} text-blue-600 hover:bg-blue-50`}
              onClick={() => setShowEmailDialog(true)}
              title="Send Email"
              data-testid={`button-email-icon-${coach.firstName}-${coach.lastName}`}
            >
              <Mail className={iconSize} />
            </Button>
          )}
          
          {coach.twitter && (
            <Button
              size="icon"
              variant="ghost"
              className={`${size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'} text-sky-500 hover:bg-sky-50`}
              onClick={() => setShowTweetDialog(true)}
              title="Send Tweet"
              data-testid={`button-tweet-icon-${coach.firstName}-${coach.lastName}`}
            >
              <XIcon />
            </Button>
          )}
          
          {coach.twitter && (
            <Button
              size="icon"
              variant="ghost"
              className={`${size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'} text-gray-500 hover:bg-gray-100`}
              onClick={handleViewProfile}
              title="View Twitter Profile"
              data-testid={`button-profile-icon-${coach.firstName}-${coach.lastName}`}
            >
              <ExternalLink className={iconSize} />
            </Button>
          )}
          
          {isAdmin && coach.phone && (
            <Button
              size="icon"
              variant="ghost"
              className={`${size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'} text-green-600 hover:bg-green-50`}
              onClick={handleCall}
              title="Call Coach"
              data-testid={`button-call-icon-${coach.firstName}-${coach.lastName}`}
            >
              <Phone className={iconSize} />
            </Button>
          )}
        </div>

        {/* Email Dialog */}
        <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-blue-600" />
                Email {coachName}
              </DialogTitle>
              <DialogDescription>
                Edit your message before sending to {coach.email}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Subject</Label>
                <Input
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  data-testid="input-email-subject"
                />
              </div>
              <div>
                <Label>Message</Label>
                <Textarea
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  rows={8}
                  data-testid="input-email-body"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowEmailDialog(false)} disabled={sendGmailMutation.isPending}>
                Cancel
              </Button>
              {emailSent ? (
                <Button className="bg-green-600 hover:bg-green-700" disabled>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Sent!
                </Button>
              ) : (
                <Button 
                  onClick={handleSendEmail} 
                  className={gmailConnected ? "bg-green-600 hover:bg-green-700" : "bg-blue-600 hover:bg-blue-700"} 
                  data-testid="button-send-email"
                  disabled={sendGmailMutation.isPending}
                >
                  {sendGmailMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : gmailConnected ? (
                    <Send className="h-4 w-4 mr-2" />
                  ) : (
                    <Mail className="h-4 w-4 mr-2" />
                  )}
                  {gmailConnected ? "Send Email" : "Open Email App"}
                </Button>
              )}
            </DialogFooter>
            {gmailConnected && (
              <p className="text-xs text-green-600 text-center mt-2">
                Gmail connected - email will be sent directly from your account
              </p>
            )}
          </DialogContent>
        </Dialog>

        {/* Tweet Dialog */}
        <Dialog open={showTweetDialog} onOpenChange={setShowTweetDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <XIcon />
                Tweet to {coachName}
              </DialogTitle>
              <DialogDescription>
                Edit your tweet before posting
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Tweet</Label>
                <Textarea
                  value={tweetText}
                  onChange={(e) => setTweetText(e.target.value)}
                  rows={4}
                  maxLength={280}
                  data-testid="input-tweet-text"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {tweetText.length}/280 characters
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowTweetDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleSendTweet} className="bg-sky-500 hover:bg-sky-600" data-testid="button-send-tweet">
                <XIcon />
                <span className="ml-2">Post Tweet</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {coach.email && (
          <Button
            size={buttonSize}
            variant="outline"
            className="text-blue-600 hover:bg-blue-50 border-blue-200"
            onClick={() => setShowEmailDialog(true)}
            data-testid={`button-email-${coach.firstName}-${coach.lastName}`}
          >
            <Mail className={`${iconSize} mr-1.5`} />
            Email
          </Button>
        )}
        
        {coach.twitter && (
          <Button
            size={buttonSize}
            variant="outline"
            className="text-sky-500 hover:bg-sky-50 border-sky-200"
            onClick={() => setShowTweetDialog(true)}
            data-testid={`button-tweet-${coach.firstName}-${coach.lastName}`}
          >
            <XIcon />
            <span className="ml-1.5">Tweet</span>
          </Button>
        )}
        
        {coach.twitter && (
          <Button
            size={buttonSize}
            variant="ghost"
            className="text-gray-500"
            onClick={handleViewProfile}
            data-testid={`button-profile-${coach.firstName}-${coach.lastName}`}
          >
            <ExternalLink className={`${iconSize} mr-1.5`} />
            Profile
          </Button>
        )}
        
        {isAdmin && coach.phone && (
          <Button
            size={buttonSize}
            variant="ghost"
            className="text-green-600"
            onClick={handleCall}
            data-testid={`button-call-${coach.firstName}-${coach.lastName}`}
          >
            <Phone className={`${iconSize} mr-1.5`} />
            Call
          </Button>
        )}
      </div>

      {/* Email Dialog */}
      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-blue-600" />
              Email {coachName}
            </DialogTitle>
            <DialogDescription>
              Edit your message before sending to {coach.email}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Subject</Label>
              <Input
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                data-testid="input-email-subject"
              />
            </div>
            <div>
              <Label>Message</Label>
              <Textarea
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                rows={8}
                data-testid="input-email-body"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEmailDialog(false)} disabled={sendGmailMutation.isPending}>
              Cancel
            </Button>
            {emailSent ? (
              <Button className="bg-green-600 hover:bg-green-700" disabled>
                <CheckCircle className="h-4 w-4 mr-2" />
                Sent!
              </Button>
            ) : (
              <Button 
                onClick={handleSendEmail} 
                className={gmailConnected ? "bg-green-600 hover:bg-green-700" : "bg-blue-600 hover:bg-blue-700"} 
                data-testid="button-send-email"
                disabled={sendGmailMutation.isPending}
              >
                {sendGmailMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : gmailConnected ? (
                  <Send className="h-4 w-4 mr-2" />
                ) : (
                  <Mail className="h-4 w-4 mr-2" />
                )}
                {gmailConnected ? "Send Email" : "Open Email App"}
              </Button>
            )}
          </DialogFooter>
          {gmailConnected && (
            <p className="text-xs text-green-600 text-center mt-2">
              Gmail connected - email will be sent directly from your account
            </p>
          )}
        </DialogContent>
      </Dialog>

      {/* Tweet Dialog */}
      <Dialog open={showTweetDialog} onOpenChange={setShowTweetDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XIcon />
              Tweet to {coachName}
            </DialogTitle>
            <DialogDescription>
              Edit your tweet before posting
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tweet</Label>
              <Textarea
                value={tweetText}
                onChange={(e) => setTweetText(e.target.value)}
                rows={4}
                maxLength={280}
                data-testid="input-tweet-text"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {tweetText.length}/280 characters
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTweetDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSendTweet} className="bg-sky-500 hover:bg-sky-600" data-testid="button-send-tweet">
              <XIcon />
              <span className="ml-2">Post Tweet</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
