import { google } from 'googleapis';

const REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 
  (process.env.NODE_ENV === 'production' 
    ? 'https://cfbportal.live/api/auth/google/callback'
    : 'http://localhost:5000/api/auth/google/callback');

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  REDIRECT_URI
);

export class GmailService {
  isConfigured(): boolean {
    return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  }

  getAuthUrl(): string {
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/gmail.send'],
      prompt: 'consent',
    });
  }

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

  async refreshAccessToken(refreshToken: string): Promise<string | null> {
    try {
      oauth2Client.setCredentials({ refresh_token: refreshToken });
      const { credentials } = await oauth2Client.refreshAccessToken();
      return credentials.access_token || null;
    } catch (error) {
      console.error('[Gmail] Token refresh error:', error);
      return null;
    }
  }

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
