# IMPLEMENT EMAIL & TWITTER CONTACT BUTTONS

## OVERVIEW

Add one-click Email and Tweet buttons to coach cards throughout the app so players can easily contact coaches directly.

---

## FEATURE: Contact Buttons Component

Create a reusable component: `client/src/components/CoachContactButtons.tsx`

```tsx
import { Button } from '@/components/ui/button';
import { Mail, Twitter, Phone, ExternalLink } from 'lucide-react';
import { useUser } from '@clerk/clerk-react'; // or your auth provider

interface Coach {
  firstName: string;
  lastName: string;
  email: string | null;
  twitter: string | null;
  phone: string | null;
  schoolName: string;
  positionTitle?: string;
}

interface CoachContactButtonsProps {
  coach: Coach;
  size?: 'sm' | 'default' | 'lg';
  showLabels?: boolean;
}

export function CoachContactButtons({ 
  coach, 
  size = 'sm',
  showLabels = true 
}: CoachContactButtonsProps) {
  const { user } = useUser();
  
  const userName = user?.fullName || 'A prospective player';
  const userEmail = user?.primaryEmailAddress?.emailAddress || '';
  
  // Build email URL with pre-filled template
  const handleEmail = () => {
    const subject = encodeURIComponent(
      `Transfer Portal Inquiry - ${coach.schoolName} Football`
    );
    
    const body = encodeURIComponent(
      `Hello Coach ${coach.lastName},\n\n` +
      `My name is ${userName} and I am a college football player interested in the transfer portal. ` +
      `I am very interested in the program at ${coach.schoolName} and would love to learn more about potential opportunities.\n\n` +
      `I would greatly appreciate the chance to discuss how I can contribute to your team.\n\n` +
      `Thank you for your time and consideration.\n\n` +
      `Best regards,\n${userName}` +
      (userEmail ? `\n${userEmail}` : '')
    );
    
    window.open(`mailto:${coach.email}?subject=${subject}&body=${body}`, '_blank');
  };
  
  // Build tweet URL with pre-filled message
  const handleTweet = () => {
    const twitterHandle = coach.twitter?.replace('@', '');
    
    const tweetText = encodeURIComponent(
      `@${twitterHandle} Hello Coach ${coach.lastName}! ` +
      `I'm a football player interested in ${coach.schoolName}. ` +
      `Would love to connect about potential opportunities! 🏈`
    );
    
    window.open(`https://twitter.com/intent/tweet?text=${tweetText}`, '_blank');
  };
  
  // Open Twitter profile (for DM)
  const handleViewTwitter = () => {
    const twitterHandle = coach.twitter?.replace('@', '');
    window.open(`https://twitter.com/${twitterHandle}`, '_blank');
  };
  
  // Phone call
  const handleCall = () => {
    const cleanPhone = coach.phone?.replace(/[^0-9]/g, '');
    window.open(`tel:${cleanPhone}`, '_blank');
  };

  return (
    <div className="flex flex-wrap gap-2">
      {/* Email Button */}
      {coach.email && coach.email !== '-' && (
        <Button
          size={size}
          variant="outline"
          className="text-blue-600 hover:bg-blue-50 hover:text-blue-700 border-blue-200"
          onClick={handleEmail}
        >
          <Mail className="h-4 w-4" />
          {showLabels && <span className="ml-1">Email</span>}
        </Button>
      )}
      
      {/* Tweet Button */}
      {coach.twitter && coach.twitter !== '-' && (
        <Button
          size={size}
          variant="outline"
          className="text-sky-500 hover:bg-sky-50 hover:text-sky-600 border-sky-200"
          onClick={handleTweet}
        >
          <Twitter className="h-4 w-4" />
          {showLabels && <span className="ml-1">Tweet</span>}
        </Button>
      )}
      
      {/* View Twitter Profile (for DM) */}
      {coach.twitter && coach.twitter !== '-' && (
        <Button
          size={size}
          variant="ghost"
          className="text-gray-500 hover:text-gray-700"
          onClick={handleViewTwitter}
          title="View Twitter Profile to DM"
        >
          <ExternalLink className="h-4 w-4" />
          {showLabels && <span className="ml-1">Profile</span>}
        </Button>
      )}
      
      {/* Phone Button */}
      {coach.phone && coach.phone !== '-' && (
        <Button
          size={size}
          variant="ghost"
          className="text-green-600 hover:bg-green-50 hover:text-green-700"
          onClick={handleCall}
        >
          <Phone className="h-4 w-4" />
          {showLabels && <span className="ml-1">Call</span>}
        </Button>
      )}
    </div>
  );
}

export default CoachContactButtons;
```

---

## ADD TO COACH CARDS

### Update CoachCard.tsx (or wherever coach cards are displayed):

```tsx
import CoachContactButtons from '@/components/CoachContactButtons';

// Inside your coach card component, add the contact buttons:

<Card className="coach-card">
  <CardContent>
    {/* Existing coach info */}
    <h3 className="font-bold">{coach.firstName} {coach.lastName}</h3>
    <p className="text-sm text-muted-foreground">{coach.schoolName}</p>
    <p className="text-sm">{coach.positionTitle}</p>
    
    {/* ADD CONTACT BUTTONS HERE */}
    <div className="mt-3 pt-3 border-t">
      <CoachContactButtons coach={coach} />
    </div>
  </CardContent>
</Card>
```

---

## ADD TO COACH DATABASE LIST

In your coach database/list view, add contact buttons to each row:

```tsx
// In CoachDatabase.tsx or similar

import CoachContactButtons from '@/components/CoachContactButtons';

// In the table or grid view:
{coaches.map((coach) => (
  <div key={coach.id} className="flex items-center justify-between p-4 border-b">
    <div>
      <h4 className="font-semibold">{coach.firstName} {coach.lastName}</h4>
      <p className="text-sm text-muted-foreground">
        {coach.schoolName} • {coach.positionTitle}
      </p>
    </div>
    
    {/* Contact Buttons */}
    <CoachContactButtons coach={coach} size="sm" />
  </div>
))}
```

---

## ADD TO SCHOOL PROFILE PAGE

When viewing a school's staff, add contact buttons:

```tsx
// In SchoolProfile.tsx or similar

<Card>
  <CardHeader>
    <CardTitle>Coaching Staff</CardTitle>
  </CardHeader>
  <CardContent>
    {schoolCoaches.map((coach) => (
      <div key={coach.id} className="flex items-center justify-between py-3 border-b last:border-0">
        <div>
          <p className="font-medium">{coach.firstName} {coach.lastName}</p>
          <p className="text-sm text-muted-foreground">{coach.positionTitle}</p>
        </div>
        <CoachContactButtons coach={{...coach, schoolName: school.name}} size="sm" />
      </div>
    ))}
  </CardContent>
</Card>
```

---

## ADD TO EXECUTIVE SUMMARY DASHBOARD

In the Hot Opportunities and other sections:

```tsx
// When showing opportunity cards with coach info

<Card className="p-4">
  <div className="flex items-center justify-between">
    <div>
      <h4 className="font-semibold">{opportunity.schoolName}</h4>
      <p className="text-sm">{opportunity.reason}</p>
      {opportunity.keyContact && (
        <p className="text-xs text-muted-foreground mt-1">
          Contact: {opportunity.keyContact.firstName} {opportunity.keyContact.lastName}
        </p>
      )}
    </div>
    
    {opportunity.keyContact && (
      <CoachContactButtons 
        coach={{
          ...opportunity.keyContact,
          schoolName: opportunity.schoolName
        }} 
        size="sm"
        showLabels={false}  // Icons only to save space
      />
    )}
  </div>
</Card>
```

---

## QUICK CONTACT MODAL (Optional Enhancement)

Add a modal for more detailed contact options:

```tsx
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

function QuickContactModal({ coach }: { coach: Coach }) {
  const [message, setMessage] = useState('');
  
  const defaultMessage = 
    `Hello Coach ${coach.lastName},\n\n` +
    `I am a college football player interested in the transfer portal and would love to learn more about ${coach.schoolName}.\n\n` +
    `Thank you for your time.`;
  
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="default" size="sm">
          <Mail className="h-4 w-4 mr-2" />
          Contact Coach
        </Button>
      </DialogTrigger>
      
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Contact {coach.firstName} {coach.lastName}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium">{coach.positionTitle}</p>
            <p className="text-sm text-muted-foreground">{coach.schoolName}</p>
          </div>
          
          <div>
            <Label>Your Message</Label>
            <Textarea
              value={message || defaultMessage}
              onChange={(e) => setMessage(e.target.value)}
              rows={6}
              className="mt-1"
            />
          </div>
          
          <div className="flex gap-2">
            {coach.email && (
              <Button 
                className="flex-1"
                onClick={() => {
                  const subject = encodeURIComponent('Transfer Portal Inquiry');
                  const body = encodeURIComponent(message || defaultMessage);
                  window.open(`mailto:${coach.email}?subject=${subject}&body=${body}`);
                }}
              >
                <Mail className="h-4 w-4 mr-2" />
                Send Email
              </Button>
            )}
            
            {coach.twitter && (
              <Button 
                variant="outline"
                className="flex-1"
                onClick={() => {
                  const handle = coach.twitter?.replace('@', '');
                  // Twitter has character limit, so use shorter message
                  const shortMsg = `@${handle} Hello Coach! Interested in ${coach.schoolName} football. Would love to connect! 🏈`;
                  window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shortMsg)}`);
                }}
              >
                <Twitter className="h-4 w-4 mr-2" />
                Tweet
              </Button>
            )}
          </div>
          
          {coach.phone && (
            <Button variant="ghost" className="w-full" onClick={() => window.open(`tel:${coach.phone}`)}>
              <Phone className="h-4 w-4 mr-2" />
              Call {coach.phone}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

---

## LOCATIONS TO ADD CONTACT BUTTONS

Add the `<CoachContactButtons>` component to these files:

1. **CoachCard.tsx** - Individual coach cards
2. **CoachDatabase.tsx** - Coach list/grid view
3. **SchoolProfile.tsx** - School staff section
4. **ExecutiveSummary.tsx** - Hot opportunities section
5. **CoachDetail.tsx** - Individual coach detail page (if exists)
6. **SearchResults.tsx** - Search results showing coaches

---

## SUMMARY

| Button | Action | Opens |
|--------|--------|-------|
| 📧 Email | Pre-filled email | User's email app |
| 🐦 Tweet | Pre-filled tweet | Twitter compose |
| 🔗 Profile | Coach's Twitter | Twitter profile (for DM) |
| 📞 Call | Phone dialer | Phone app |

---

## GIVE TO REPLIT AI

Copy this prompt to add email and Twitter contact buttons throughout the app.
