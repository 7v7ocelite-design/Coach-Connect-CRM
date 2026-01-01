import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Mail, ExternalLink, Copy, Check, AlertCircle, Send, Loader2, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from '@/components/ui/dropdown-menu';
import { 
  detectEmailProvider, 
  getComposeUrl, 
  getProviderDisplayName,
  getAllProviders,
  type EmailProvider 
} from '@/lib/email-utils';

interface Coach {
  id?: number | string;
  firstName: string;
  lastName: string;
  email: string;
  schoolName?: string | null;
  positionTitle?: string | null;
}

interface UserEmailModalProps {
  coach: Coach;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const EMAIL_TEMPLATES = {
  introduction: {
    name: 'Introduction',
    subject: '{{Position}} from {{CurrentSchool}} - Transfer Portal Inquiry',
    body: `Dear Coach {{CoachName}},

My name is {{PlayerName}} and I am a {{Position}} currently in the transfer portal. I am reaching out because I am very interested in the {{School}} program.

A little about me:
- Position: {{Position}}
- GPA: {{GPA}}
- Current/Previous School: {{CurrentSchool}}

I believe I can make a meaningful contribution to your team and would welcome the opportunity to discuss how I might fit into your program.

{{HighlightVideo}}

Thank you for your time and consideration. I look forward to hearing from you.

Best regards,
{{PlayerName}}
{{PlayerEmail}}
{{PlayerPhone}}`
  },
  
  highlights: {
    name: 'Sending Film',
    subject: 'Game Film - {{PlayerName}} ({{Position}})',
    body: `Dear Coach {{CoachName}},

I hope this message finds you well. My name is {{PlayerName}} and I am a {{Position}} in the transfer portal.

I wanted to share my highlight film with you:
{{HighlightVideo}}

Quick stats:
- Position: {{Position}}
- GPA: {{GPA}}
- School: {{CurrentSchool}}

I would love the opportunity to speak with you about the {{School}} program.

Thank you for your time.

Best regards,
{{PlayerName}}
{{PlayerEmail}}
{{PlayerPhone}}`
  },
  
  followUp: {
    name: 'Checking In',
    subject: 'Following Up - {{PlayerName}} ({{Position}})',
    body: `Dear Coach {{CoachName}},

I hope you're doing well. I wanted to follow up on my previous message regarding my interest in the {{School}} program.

I remain very interested in the opportunity to contribute to your team as a {{Position}}.

If you have any questions or would like to schedule a call, please don't hesitate to reach out.

{{HighlightVideo}}

Thank you again for your consideration.

Best regards,
{{PlayerName}}
{{PlayerEmail}}
{{PlayerPhone}}`
  }
};

export function UserEmailModal({ coach, open, onOpenChange }: UserEmailModalProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('introduction');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<EmailProvider | null>(null);
  
  const { data: meData } = useQuery({
    queryKey: ['/api/me'],
    queryFn: () => fetch('/api/me', { credentials: 'include' }).then(r => r.json())
  });

  const { data: profileData } = useQuery({
    queryKey: ['/api/profile'],
    queryFn: () => fetch('/api/profile', { credentials: 'include' }).then(r => r.json()),
    enabled: !!meData?.user
  });

  const user = meData?.user;
  const profile = profileData;
  const gmailConnected = user?.gmailConnected === true;

  const detectedProvider = user?.email ? detectEmailProvider(user.email) : 'default';
  const activeProvider = selectedProvider || detectedProvider;

  const sendMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/user/gmail/send', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: coach.email,
          subject,
          body,
          coachId: coach.id
        })
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to send');
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ 
        title: 'Email Sent!', 
        description: `Delivered to ${coach.email}` 
      });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      if (error.message.includes('expired') || error.message.includes('reconnect')) {
        toast({ 
          title: 'Gmail Disconnected', 
          description: 'Please reconnect in Settings',
          variant: 'destructive'
        });
      } else {
        toast({ title: 'Error', description: error.message, variant: 'destructive' });
      }
    }
  });

  const injectData = (text: string): string => {
    if (!text) return '';
    
    const playerName = profile?.firstName && profile?.lastName 
      ? `${profile.firstName} ${profile.lastName}` 
      : user?.name || '[Your Name]';
    
    const replacements: Record<string, string> = {
      '{{CoachName}}': coach.lastName || 'Coach',
      '{{School}}': coach.schoolName || 'your program',
      '{{PlayerName}}': playerName,
      '{{Position}}': profile?.position || '[Your Position]',
      '{{GPA}}': profile?.gpa ? String(profile.gpa) : '[Your GPA]',
      '{{CurrentSchool}}': profile?.currentSchool || '[Your School]',
      '{{PlayerEmail}}': profile?.email || user?.email || '',
      '{{PlayerPhone}}': profile?.phone || '',
      '{{HighlightVideo}}': profile?.highlightsUrl 
        ? `Highlight Film: ${profile.highlightsUrl}` 
        : '[Add your highlight video link]',
    };

    let result = text;
    for (const [placeholder, value] of Object.entries(replacements)) {
      result = result.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value);
    }
    return result;
  };

  useEffect(() => {
    if (coach && selectedTemplate) {
      const template = EMAIL_TEMPLATES[selectedTemplate as keyof typeof EMAIL_TEMPLATES];
      if (template) {
        setSubject(injectData(template.subject));
        setBody(injectData(template.body));
      }
    }
  }, [selectedTemplate, coach, user, profile]);

  const logInteraction = async (type: string) => {
    if (!coach.id) return; // Skip logging if no coach ID
    try {
      await fetch('/api/coach-interactions', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          coachId: coach.id, 
          actionType: type, 
          notes: `Template: ${selectedTemplate}, Subject: ${subject}` 
        })
      });
    } catch (e) {
      console.log('Failed to log interaction');
    }
  };

  const handleSend = () => {
    if (gmailConnected) {
      sendMutation.mutate();
    } else {
      const composeUrl = getComposeUrl(activeProvider, {
        to: coach.email,
        subject,
        body
      });
      
      logInteraction('email');
      
      window.open(composeUrl, '_blank');
      
      toast({ 
        title: `Opening ${getProviderDisplayName(activeProvider)}...`, 
        description: 'Complete sending in your email' 
      });
      
      onOpenChange(false);
    }
  };

  const buttonText = gmailConnected 
    ? 'Send Email' 
    : activeProvider === 'default' 
      ? 'Open Email App' 
      : `Open ${getProviderDisplayName(activeProvider)}`;

  const handleCopyBody = () => {
    const fullText = `To: ${coach.email}\nSubject: ${subject}\n\n${body}`;
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    logInteraction('email');
    toast({ title: 'Copied to clipboard!', description: 'Paste into your email app' });
    setTimeout(() => setCopied(false), 2000);
  };

  const totalLength = subject.length + body.length;
  const isLongEmail = totalLength > 1500;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-green-600" />
            Email Coach {coach.lastName}
          </DialogTitle>
          <DialogDescription>
            {gmailConnected 
              ? `Sending from: ${user?.gmailEmail}`
              : 'Connect Gmail in Profile for one-click sending'
            }
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div>
            <Label className="text-sm font-medium">Email Template</Label>
            <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
              <SelectTrigger data-testid="select-email-template">
                <SelectValue placeholder="Choose a template" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="introduction">Introduction</SelectItem>
                <SelectItem value="highlights">Sending Film</SelectItem>
                <SelectItem value="followUp">Checking In</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-sm font-medium">To</Label>
            <Input value={coach.email} disabled className="bg-gray-50" data-testid="input-email-to" />
          </div>

          <div>
            <Label className="text-sm font-medium">Subject</Label>
            <Input 
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject line"
              data-testid="input-email-subject"
            />
          </div>

          <div>
            <Label className="text-sm font-medium">Message</Label>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={14}
              className="font-mono text-sm"
              placeholder="Write your message..."
              data-testid="textarea-email-body"
            />
            {isLongEmail && (
              <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                Long message - consider using "Copy Message" if mail app opens blank
              </p>
            )}
          </div>

          <div className="bg-green-50 border border-green-200 p-3 rounded-lg text-sm text-green-800">
            <strong>Tips for a great email:</strong>
            <ul className="list-disc list-inside mt-1 space-y-1">
              <li>Keep it concise and professional</li>
              <li>Include your highlight video link</li>
              <li>Mention why you're interested in their specific program</li>
              <li>Double-check your contact info is correct</li>
            </ul>
          </div>

          {user?.email?.endsWith('.edu') && !gmailConnected && (
            <p className="text-xs text-amber-600 flex items-center gap-1">
              <span>💡</span>
              Most school emails use Outlook. Use the dropdown if yours uses Gmail.
            </p>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-email">
            Cancel
          </Button>
          
          <Button 
            variant="outline"
            onClick={handleCopyBody}
            className="gap-2"
            data-testid="button-copy-email"
          >
            {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied!' : 'Copy Message'}
          </Button>
          
          {gmailConnected ? (
            <Button 
              onClick={handleSend}
              disabled={!subject.trim() || !body.trim() || sendMutation.isPending}
              className="gap-2 bg-green-600 hover:bg-green-700"
              data-testid="button-send-email"
            >
              {sendMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send Email
            </Button>
          ) : (
            <div className="flex">
              <Button 
                onClick={handleSend}
                disabled={!subject.trim() || !body.trim()}
                className="gap-2 bg-green-600 hover:bg-green-700 rounded-r-none"
                data-testid="button-send-email"
              >
                <Mail className="h-4 w-4" />
                {buttonText}
              </Button>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    className="px-2 bg-green-600 hover:bg-green-700 rounded-l-none border-l border-green-500"
                    disabled={!subject.trim() || !body.trim()}
                    data-testid="button-email-provider-dropdown"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel className="text-xs text-gray-500">
                    Open with different app
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {getAllProviders().map((provider) => (
                    <DropdownMenuItem 
                      key={provider.value}
                      onClick={() => setSelectedProvider(provider.value)}
                      className="flex items-center justify-between"
                      data-testid={`dropdown-provider-${provider.value}`}
                    >
                      {provider.label}
                      {activeProvider === provider.value && (
                        <Check className="h-4 w-4 text-green-600" />
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
