import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Mail, Phone, ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { UserEmailModal } from "@/components/UserEmailModal";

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
  const isAdmin = (user as any)?.isAdmin;
  
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showTweetDialog, setShowTweetDialog] = useState(false);
  
  const schoolName = coach.schoolName || 'your program';
  const coachName = `${coach.firstName} ${coach.lastName}`;
  
  const twitterHandle = coach.twitter?.replace('@', '') || '';
  const [tweetText, setTweetText] = useState(
    `@${twitterHandle} Hello Coach! Interested in ${schoolName} football. Would love to connect!`
  );
  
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
              onClick={() => setShowEmailModal(true)}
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

        {/* Email Modal with Templates */}
        {coach.email && (
          <UserEmailModal
            coach={{
              firstName: coach.firstName,
              lastName: coach.lastName,
              email: coach.email,
              schoolName: coach.schoolName
            }}
            open={showEmailModal}
            onOpenChange={setShowEmailModal}
          />
        )}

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
            onClick={() => setShowEmailModal(true)}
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

      {/* Email Modal with Templates */}
      {coach.email && (
        <UserEmailModal
          coach={{
            firstName: coach.firstName,
            lastName: coach.lastName,
            email: coach.email,
            schoolName: coach.schoolName
          }}
          open={showEmailModal}
          onOpenChange={setShowEmailModal}
        />
      )}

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
