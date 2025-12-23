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

  isConfigured(): boolean {
    return !!(this.apiKey && this.searchEngineId);
  }

  async search(query: string, numResults: number = 10): Promise<SearchResult[]> {
    if (!this.isConfigured()) {
      console.error('[GoogleSearch] Not configured');
      return [];
    }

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

  async findCoachTwitter(coachName: string, schoolName: string): Promise<{
    twitter: string | null;
    confidence: number;
    source: string | null;
  }> {
    const queries = [
      `${coachName} ${schoolName} football coach twitter`,
      `${coachName} ${schoolName} twitter @`,
      `"${coachName}" site:twitter.com ${schoolName} football`,
    ];

    for (const query of queries) {
      const results = await this.search(query, 5);
      
      for (const result of results) {
        if (result.link.includes('twitter.com/') || result.link.includes('x.com/')) {
          const match = result.link.match(/(?:twitter\.com|x\.com)\/(@?[\w]+)/i);
          if (match) {
            const handle = match[1].replace('@', '');
            if (!['search', 'hashtag', 'i', 'intent', 'share'].includes(handle.toLowerCase())) {
              return {
                twitter: handle,
                confidence: 0.85,
                source: result.link,
              };
            }
          }
        }
        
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

  async findCoachEmail(coachName: string, schoolName: string): Promise<{
    email: string | null;
    confidence: number;
    source: string | null;
  }> {
    const query = `${coachName} ${schoolName} football coach email contact`;
    const results = await this.search(query, 10);

    for (const result of results) {
      const emailMatch = result.snippet.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
      if (emailMatch) {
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

  async searchCoachingNews(schoolName?: string): Promise<SearchResult[]> {
    const baseQuery = schoolName 
      ? `${schoolName} football coach hired OR fired OR leaving`
      : `college football coach hired OR fired OR "new coach"`;
    
    return this.search(baseQuery, 10);
  }

  async searchPortalNews(schoolName?: string, position?: string): Promise<SearchResult[]> {
    let query = 'college football transfer portal';
    if (schoolName) query += ` ${schoolName}`;
    if (position) query += ` ${position}`;
    
    return this.search(query, 10);
  }
}

export const googleSearch = new GoogleSearchService();
