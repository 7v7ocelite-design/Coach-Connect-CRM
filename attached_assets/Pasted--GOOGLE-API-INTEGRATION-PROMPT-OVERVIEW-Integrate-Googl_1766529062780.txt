# GOOGLE API INTEGRATION PROMPT

## OVERVIEW

Integrate Google Custom Search and Gmail APIs into the CFB Portal app.

**Credentials are in Replit Secrets:**
- GOOGLE_API_KEY
- GOOGLE_SEARCH_ENGINE_ID
- GOOGLE_CLIENT_ID
- GOOGLE_CLIENT_SECRET

---

## INTEGRATION 1: Google Custom Search (Find Coach Info)

### Purpose:
Enhance the AI Research Agent to find coach Twitter handles, emails, and info using Google Search.

### Create Service: `server/services/google-search.ts`

```typescript
// server/services/google-search.ts

interface SearchResult {
  title: string;
  link: string;
  snippet: string;
}

interface GoogleSearchResponse {
  items?: SearchResult[];
  searchInformation?: {
    totalResults: string;
  };
}

export class GoogleSearchService {
  private apiKey: string;
  private searchEngineId: string;
  private baseUrl = 'https://www.googleapis.com/customsearch/v1';

  constructor() {
    this.apiKey = process.env.GOOGLE_API_KEY || '';
    this.searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID || '';
    
    if (!this.apiKey || !this.searchEngineId) {
      console.warn('[GoogleSearch] Missing API key or Search Engine ID');
    }
  }

  /**
   * Search Google for any query
   */
  async search(query: string, numResults: number = 10): Promise<SearchResult[]> {
    try {
      const url = new URL(this.baseUrl);
      url.searchParams.set('key', this.apiKey);
      url.searchParams.set('cx', this.searchEngineId);
      url.searchParams.set('q', query);
      url.searchParams.set('num', Math.min(numResults, 10).toString());

      const response = await fetch(url.toString());
      
      if (!response.ok) {
        const error = await response.text();
        console.error('[GoogleSearch] API error:', error);
        return [];
      }

      const data: GoogleSearchResponse = await response.json();
      return data.items || [];
    } catch (error) {
      console.error('[GoogleSearch] Search error:', error);
      return [];
    }
  }

  /**
   * Search for a coach's Twitter handle
   */
  async findCoachTwitter(coachName: string, schoolName: string): Promise<{
    twitter: string | null;
    confidence: number;
    source: string | null;
  }> {
    // Try multiple search queries
    const queries = [
      `${coachName} ${schoolName} football coach twitter`,
      `${coachName} ${schoolName} twitter @`,
      `"${coachName}" site:twitter.com ${schoolName} football`,
    ];

    for (const query of queries) {
      const results = await this.search(query, 5);
      
      for (const result of results) {
        // Check if it's a Twitter/X link
        if (result.link.includes('twitter.com/') || result.link.includes('x.com/')) {
          // Extract handle from URL
          const match = result.link.match(/(?:twitter\.com|x\.com)\/(@?[\w]+)/i);
          if (match) {
            const handle = match[1].replace('@', '');
            // Skip common non-profile pages
            if (!['search', 'hashtag', 'i', 'intent', 'share'].includes(handle.toLowerCase())) {
              return {
                twitter: handle,
                confidence: 0.85,
                source: result.link,
              };
            }
          }
        }
        
        // Check snippet for @ mentions
        const twitterMatch = result.snippet.match(/@([\w]+)/);
        if (twitterMatch && result.snippet.toLowerCase().includes(coachName.toLowerCase().split(' ')[1])) {
          return {
            twitter: twitterMatch[1],
            confidence: 0.70,
            source: result.link,
          };
        }
      }
    }

    return { twitter: null, confidence: 0, source: null };
  }

  /**
   * Search for a coach's email
   */
  async findCoachEmail(coachName: string, schoolName: string): Promise<{
    email: string | null;
    confidence: number;
    source: string | null;
  }> {
    const query = `${coachName} ${schoolName} football coach email contact`;
    const results = await this.search(query, 10);

    for (const result of results) {
      // Look for email patterns in snippets
      const emailMatch = result.snippet.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
      if (emailMatch) {
        // Verify it looks like a school email
        const email = emailMatch[0].toLowerCase();
        if (email.includes('.edu') || email.includes(schoolName.toLowerCase().replace(/\s/g, ''))) {
          return {
            email: email,
            confidence: 0.75,
            source: result.link,
          };
        }
      }
    }

    return { email: null, confidence: 0, source: null };
  }

  /**
   * Search for school staff directory
   */
  async findSchoolStaffPage(schoolName: string): Promise<string | null> {
    const query = `${schoolName} football coaching staff directory site:.edu`;
    const results = await this.search(query, 5);

    for (const result of results) {
      if (result.link.includes('.edu') && 
          (result.link.includes('staff') || result.link.includes('coach') || result.link.includes('directory'))) {
        return result.link;
      }
    }

    return null;
  }

  /**
   * Search for GM/Director of Player Personnel
   */
  async findSchoolGM(schoolName: string): Promise<{
    name: string | null;
    title: string | null;
    twitter: string | null;
    confidence: number;
    source: string | null;
  }> {
    const queries = [
      `${schoolName} football "general manager"`,
      `${schoolName} football "director of player personnel"`,
      `${schoolName} football "director of football operations"`,
    ];

    for (const query of queries) {
      const results = await this.search(query, 5);
      
      // Would need AI to parse these results
      // For now, return the top result for manual review
      if (results.length > 0) {
        return {
          name: null,
          title: null,
          twitter: null,
          confidence: 0.5,
          source: results[0].link,
        };
      }
    }

    return { name: null, title: null, twitter: null, confidence: 0, source: null };
  }

  /**
   * Search for recent coaching news
   */
  async searchCoachingNews(schoolName?: string): Promise<SearchResult[]> {
    const baseQuery = schoolName 
      ? `${schoolName} football coach hired OR fired OR leaving`
      : `college football coach hired OR fired OR "new coach"`;
    
    return this.search(baseQuery, 10);
  }

  /**
   * Search for portal news
   */
  async searchPortalNews(schoolName?: string, position?: string): Promise<SearchResult[]> {
    let query = 'college football transfer portal';
    if (schoolName) query += ` ${schoolName}`;
    if (position) query += ` ${position}`;
    
    return this.search(query, 10);
  }
}

export const googleSearch = new GoogleSearchService();
```

---

## INTEGRATION 2: Enhance AI Research Agent with Google Search

Update the research agent to use Google Search alongside Twitter:

```typescript
// Update server/services/research-agent.ts

import { googleSearch } from './google-search';

// In your findCoachTwitter method, add Google Search as a fallback:

async function findCoachTwitterHandle(coach: Coach): Promise<ResearchResult> {
  // Step 1: Try Twitter API first (existing code)
  const twitterResult = await searchTwitterForCoach(coach);
  
  if (twitterResult.twitter && twitterResult.confidence >= 0.7) {
    return twitterResult;
  }
  
  // Step 2: Fall back to Google Search
  const googleResult = await googleSearch.findCoachTwitter(
    `${coach.firstName} ${coach.lastName}`,
    coach.schoolName
  );
  
  if (googleResult.twitter && googleResult.confidence >= 0.7) {
    return {
      twitter: googleResult.twitter,
      confidence: googleResult.confidence,
      source: 'google_search',
      sourceUrl: googleResult.source,
    };
  }
  
  // Step 3: Combine results and use AI to verify
  // ... existing AI verification code
  
  return { twitter: null, confidence: 0, source: null };
}
```

---

## INTEGRATION 3: Gmail API (Send Emails Directly)

### Create Service: `server/services/gmail.ts`

```typescript
// server/services/gmail.ts

import { google } from 'googleapis';

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI || 'https://cfbportal.live/api/auth/google/callback'
);

export class GmailService {
  /**
   * Generate OAuth URL for user to authorize Gmail access
   */
  getAuthUrl(): string {
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/gmail.send'],
      prompt: 'consent',
    });
  }

  /**
   * Exchange authorization code for tokens
   */
  async getTokensFromCode(code: string): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    const { tokens } = await oauth2Client.getToken(code);
    return {
      accessToken: tokens.access_token || '',
      refreshToken: tokens.refresh_token || '',
    };
  }

  /**
   * Send email using user's Gmail
   */
  async sendEmail(
    accessToken: string,
    to: string,
    subject: string,
    body: string,
    fromName?: string
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    try {
      oauth2Client.setCredentials({ access_token: accessToken });
      const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

      // Create email in RFC 2822 format
      const emailLines = [
        `To: ${to}`,
        `Subject: ${subject}`,
        'Content-Type: text/plain; charset=utf-8',
        'MIME-Version: 1.0',
        '',
        body,
      ];
      
      const email = emailLines.join('\r\n');
      const encodedEmail = Buffer.from(email)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const response = await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: encodedEmail,
        },
      });

      return {
        success: true,
        messageId: response.data.id || undefined,
      };
    } catch (error: any) {
      console.error('[Gmail] Send error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

export const gmailService = new GmailService();
```

---

## INTEGRATION 4: Gmail API Routes

```typescript
// Add to server/routes.ts

import { gmailService } from './services/gmail';

// Gmail OAuth callback
app.get('/api/auth/google/callback', async (req, res) => {
  const { code } = req.query;
  
  if (!code || typeof code !== 'string') {
    return res.redirect('/settings?error=missing_code');
  }
  
  try {
    const tokens = await gmailService.getTokensFromCode(code);
    
    // Store tokens in user's session or database
    // For now, store in session
    req.session.gmailAccessToken = tokens.accessToken;
    req.session.gmailRefreshToken = tokens.refreshToken;
    req.session.gmailConnected = true;
    
    res.redirect('/settings?gmail=connected');
  } catch (error) {
    console.error('[Gmail] OAuth error:', error);
    res.redirect('/settings?error=oauth_failed');
  }
});

// Get Gmail auth URL
app.get('/api/gmail/auth-url', requireAuth, (req, res) => {
  const url = gmailService.getAuthUrl();
  res.json({ url });
});

// Check Gmail connection status
app.get('/api/gmail/status', requireAuth, (req, res) => {
  res.json({
    connected: req.session.gmailConnected || false,
  });
});

// Send email via Gmail
app.post('/api/gmail/send', requireAuth, async (req, res) => {
  const { to, subject, body } = req.body;
  
  if (!req.session.gmailAccessToken) {
    return res.status(401).json({ error: 'Gmail not connected' });
  }
  
  const result = await gmailService.sendEmail(
    req.session.gmailAccessToken,
    to,
    subject,
    body
  );
  
  if (result.success) {
    res.json({ success: true, messageId: result.messageId });
  } else {
    res.status(500).json({ error: result.error });
  }
});
```

---

## INTEGRATION 5: Frontend Gmail Connect Button

```tsx
// client/src/components/GmailConnect.tsx

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Mail, Check, ExternalLink } from 'lucide-react';

export default function GmailConnect() {
  const { data: status } = useQuery({
    queryKey: ['gmail-status'],
    queryFn: async () => {
      const res = await fetch('/api/gmail/status', { credentials: 'include' });
      return res.json();
    },
  });

  const connectMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/gmail/auth-url', { credentials: 'include' });
      const { url } = await res.json();
      window.location.href = url;
    },
  });

  if (status?.connected) {
    return (
      <div className="flex items-center gap-2 text-green-600">
        <Check className="h-4 w-4" />
        <span>Gmail Connected</span>
      </div>
    );
  }

  return (
    <Button 
      onClick={() => connectMutation.mutate()}
      disabled={connectMutation.isPending}
      variant="outline"
    >
      <Mail className="h-4 w-4 mr-2" />
      Connect Gmail
      <ExternalLink className="h-3 w-3 ml-2" />
    </Button>
  );
}
```

---

## INTEGRATION 6: Update Contact Buttons to Use Gmail API

```tsx
// Update CoachContactButtons.tsx to support Gmail API sending

function CoachContactButtons({ coach }: { coach: Coach }) {
  const { data: gmailStatus } = useQuery({
    queryKey: ['gmail-status'],
    queryFn: async () => {
      const res = await fetch('/api/gmail/status', { credentials: 'include' });
      return res.json();
    },
  });

  const sendEmailMutation = useMutation({
    mutationFn: async (emailData: { to: string; subject: string; body: string }) => {
      const res = await fetch('/api/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(emailData),
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Email Sent!', description: `Email sent to ${coach.firstName} ${coach.lastName}` });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to send email', variant: 'destructive' });
    },
  });

  const handleEmail = () => {
    if (gmailStatus?.connected) {
      // Send directly via Gmail API
      sendEmailMutation.mutate({
        to: coach.email,
        subject: `Transfer Portal Inquiry - ${coach.schoolName} Football`,
        body: `Hello Coach ${coach.lastName},\n\nI am a college football player interested in the transfer portal...`,
      });
    } else {
      // Fall back to mailto:
      const subject = encodeURIComponent(`Transfer Portal Inquiry - ${coach.schoolName}`);
      const body = encodeURIComponent(`Hello Coach ${coach.lastName},...`);
      window.open(`mailto:${coach.email}?subject=${subject}&body=${body}`);
    }
  };

  return (
    <Button onClick={handleEmail}>
      <Mail className="h-4 w-4 mr-2" />
      {gmailStatus?.connected ? 'Send Email' : 'Email'}
    </Button>
  );
}
```

---

## INSTALL DEPENDENCIES

Run in Replit shell:

```bash
npm install googleapis
```

---

## SUMMARY

| Feature | What It Does |
|---------|--------------|
| Google Custom Search | Find coach Twitter handles, emails, staff pages |
| Gmail API | Send emails directly from app (no mailto:) |
| Enhanced Research Agent | Uses Google + Twitter for better results |

---

## TEST AFTER INTEGRATION

1. **Test Custom Search:**
   - Go to Admin > Research Agent
   - Run search for a coach
   - Verify Google Search is being used as fallback

2. **Test Gmail:**
   - Go to Settings
   - Click "Connect Gmail"
   - Authorize access
   - Send test email to yourself

---

Give this entire prompt to Replit AI to integrate the Google APIs!
