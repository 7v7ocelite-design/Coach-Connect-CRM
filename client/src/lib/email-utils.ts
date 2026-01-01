export type EmailProvider = 'gmail' | 'outlook' | 'yahoo' | 'default';

interface ComposeParams {
  to: string;
  subject: string;
  body: string;
}

export function detectEmailProvider(email: string): EmailProvider {
  if (!email) return 'default';
  
  const domain = email.split('@')[1]?.toLowerCase() || '';
  
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return 'gmail';
  }
  
  if (
    domain === 'outlook.com' || 
    domain === 'hotmail.com' || 
    domain === 'live.com' ||
    domain === 'msn.com'
  ) {
    return 'outlook';
  }
  
  if (domain === 'yahoo.com' || domain === 'ymail.com') {
    return 'yahoo';
  }
  
  if (domain.endsWith('.edu')) {
    return 'outlook';
  }
  
  if (domain === 'icloud.com' || domain === 'me.com' || domain === 'mac.com') {
    return 'default';
  }
  
  return 'default';
}

export function getComposeUrl(provider: EmailProvider, params: ComposeParams): string {
  const { to, subject, body } = params;
  const encodedSubject = encodeURIComponent(subject);
  const encodedBody = encodeURIComponent(body);
  
  switch (provider) {
    case 'gmail':
      return `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${encodedSubject}&body=${encodedBody}`;
    
    case 'outlook':
      return `https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${encodedSubject}&body=${encodedBody}`;
    
    case 'yahoo':
      return `https://compose.mail.yahoo.com/?to=${to}&subject=${encodedSubject}&body=${encodedBody}`;
    
    case 'default':
    default:
      return `mailto:${to}?subject=${encodedSubject}&body=${encodedBody}`;
  }
}

export function getProviderDisplayName(provider: EmailProvider): string {
  switch (provider) {
    case 'gmail': return 'Gmail';
    case 'outlook': return 'Outlook';
    case 'yahoo': return 'Yahoo Mail';
    default: return 'Email App';
  }
}

export function getAllProviders(): { value: EmailProvider; label: string }[] {
  return [
    { value: 'gmail', label: 'Gmail Web' },
    { value: 'outlook', label: 'Outlook Web' },
    { value: 'yahoo', label: 'Yahoo Web' },
    { value: 'default', label: 'Default Email App' }
  ];
}
