import { Button } from "@/components/ui/button";
import { Mail, Phone, ExternalLink } from "lucide-react";

interface Coach {
  firstName: string;
  lastName: string;
  email: string | null;
  twitter: string | null;
  phone: string | null;
  schoolName: string | null;
}

interface UserProfile {
  name?: string;
  position?: string;
  currentSchool?: string;
}

interface CoachContactButtonsProps {
  coach: Coach;
  userProfile?: UserProfile;
  compact?: boolean;
}

export default function CoachContactButtons({ coach, userProfile, compact = false }: CoachContactButtonsProps) {
  const coachFullName = `${coach.firstName} ${coach.lastName}`;
  const userName = userProfile?.name || 'A Transfer Portal Athlete';
  const userPosition = userProfile?.position || 'Student-Athlete';
  const userSchool = userProfile?.currentSchool || 'my current program';
  
  const emailSubject = encodeURIComponent(
    `Transfer Portal Inquiry - ${userPosition} from ${userSchool}`
  );
  const emailBody = encodeURIComponent(
    `Hello Coach ${coach.lastName},\n\n` +
    `My name is ${userName} and I am a ${userPosition} ` +
    `currently at ${userSchool}. I am entering the transfer portal ` +
    `and am very interested in the program at ${coach.schoolName || 'your school'}.\n\n` +
    `I would love the opportunity to discuss how I can contribute to your team.\n\n` +
    `Thank you for your time,\n${userName}`
  );
  
  const twitterHandle = coach.twitter?.replace('@', '') || '';
  const tweetText = encodeURIComponent(
    `@${twitterHandle} Hello Coach! I'm a ${userPosition} entering the portal ` +
    `and very interested in ${coach.schoolName || 'your program'}. Would love to connect!`
  );
  
  const handleEmail = () => {
    if (coach.email) {
      window.open(`mailto:${coach.email}?subject=${emailSubject}&body=${emailBody}`);
    }
  };
  
  const handleTweet = () => {
    if (coach.twitter) {
      window.open(`https://twitter.com/intent/tweet?text=${tweetText}`, '_blank');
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

  if (compact) {
    return (
      <div className="flex gap-1">
        {coach.email && (
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-blue-600 hover:bg-blue-50"
            onClick={handleEmail}
            title="Send Email"
            data-testid={`button-email-${coach.firstName}-${coach.lastName}`}
          >
            <Mail className="h-4 w-4" />
          </Button>
        )}
        
        {coach.twitter && (
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-sky-500 hover:bg-sky-50"
            onClick={handleTweet}
            title="Send Tweet"
            data-testid={`button-tweet-${coach.firstName}-${coach.lastName}`}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </Button>
        )}
        
        {coach.twitter && (
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-gray-500 hover:bg-gray-100"
            onClick={handleViewProfile}
            title="View Twitter Profile"
            data-testid={`button-profile-${coach.firstName}-${coach.lastName}`}
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
        )}
        
        {coach.phone && (
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-green-600 hover:bg-green-50"
            onClick={handleCall}
            title="Call Coach"
            data-testid={`button-call-${coach.firstName}-${coach.lastName}`}
          >
            <Phone className="h-4 w-4" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {coach.email && (
        <Button
          size="sm"
          variant="outline"
          className="text-blue-600 hover:bg-blue-50 border-blue-200"
          onClick={handleEmail}
          data-testid={`button-email-${coach.firstName}-${coach.lastName}`}
        >
          <Mail className="h-4 w-4 mr-1" />
          Email
        </Button>
      )}
      
      {coach.twitter && (
        <Button
          size="sm"
          variant="outline"
          className="text-sky-500 hover:bg-sky-50 border-sky-200"
          onClick={handleTweet}
          data-testid={`button-tweet-${coach.firstName}-${coach.lastName}`}
        >
          <svg className="h-4 w-4 mr-1" viewBox="0 0 24 24" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
          Tweet
        </Button>
      )}
      
      {coach.twitter && (
        <Button
          size="sm"
          variant="ghost"
          className="text-gray-500"
          onClick={handleViewProfile}
          data-testid={`button-profile-${coach.firstName}-${coach.lastName}`}
        >
          <ExternalLink className="h-4 w-4 mr-1" />
          Profile
        </Button>
      )}
      
      {coach.phone && (
        <Button
          size="sm"
          variant="ghost"
          className="text-green-600"
          onClick={handleCall}
          data-testid={`button-call-${coach.firstName}-${coach.lastName}`}
        >
          <Phone className="h-4 w-4 mr-1" />
          Call
        </Button>
      )}
    </div>
  );
}
