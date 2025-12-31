interface SearchResult {
  title: string;
  snippet: string;
  link: string;
  publishedDate?: string;
}

interface GoogleSearchResponse {
  items?: any[];
  searchInformation?: {
    totalResults: string;
  };
}

interface CoachingNewsResult {
  school: string;
  related_school: string;
  headline: string;
  summary: string;
  news_type: string;
  position: string | null;
  coach_name: string | null;
  source_url: string;
  published_at: string | null;
  signal_strength: number;
  confidence_score: number;
  source: string;
  division: string;
  scraped_at: string;
}

const HIRE_KEYWORDS = ['hire', 'hired', 'hires', 'hiring', 'names', 'named', 'announces', 'adds', 'brings in', 'tabs'];
const FIRE_KEYWORDS = ['fire', 'fired', 'fires', 'firing', 'dismiss', 'dismissed', 'let go', 'parting ways', 'out as'];
const RESIGN_KEYWORDS = ['resign', 'resigned', 'resigns', 'resignation', 'steps down', 'leaving', 'departs'];
const PROMOTE_KEYWORDS = ['promote', 'promoted', 'promotion', 'elevate', 'elevated'];

const POSITION_KEYWORDS: Record<string, string[]> = {
  'Head Coach': ['head coach', 'hc'],
  'Offensive Coordinator': ['offensive coordinator', 'oc', 'play caller'],
  'Defensive Coordinator': ['defensive coordinator', 'dc'],
  'QB Coach': ['quarterback coach', 'qb coach', 'quarterbacks coach'],
  'RB Coach': ['running back coach', 'rb coach', 'running backs coach'],
  'WR Coach': ['wide receiver coach', 'wr coach', 'receivers coach'],
  'OL Coach': ['offensive line coach', 'ol coach', 'o-line coach'],
  'DL Coach': ['defensive line coach', 'dl coach', 'd-line coach'],
  'LB Coach': ['linebacker coach', 'lb coach', 'linebackers coach'],
  'DB Coach': ['defensive back coach', 'db coach', 'secondary coach'],
  'Special Teams': ['special teams coordinator', 'special teams coach'],
  'Recruiting Coordinator': ['recruiting coordinator', 'director of recruiting'],
  'Director of Player Personnel': ['player personnel', 'director of player personnel', 'gm'],
};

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
  
  async searchCoachingNews(school: string): Promise<CoachingNewsResult[]> {
    if (!this.isConfigured()) {
      console.error('[GoogleSearch] API credentials not configured');
      return [];
    }

    const results: CoachingNewsResult[] = [];
    
    const queries = [
      `"${school}" football coach hired`,
      `"${school}" football coach fired`,
      `"${school}" football coaching staff`,
      `"${school}" football coordinator`
    ];

    for (const query of queries) {
      try {
        const searchResults = await this.executeSearch(query);
        
        for (const result of searchResults) {
          const processed = this.processResult(school, result);
          if (processed) {
            results.push(processed);
          }
        }
      } catch (error) {
        console.error(`[GoogleSearch] Search error for "${query}":`, error);
      }
    }

    const unique = results.filter((r, i, arr) => 
      arr.findIndex(x => x.headline === r.headline) === i
    );

    return unique;
  }

  private async executeSearch(query: string): Promise<SearchResult[]> {
    const url = new URL(this.baseUrl);
    url.searchParams.set('key', this.apiKey);
    url.searchParams.set('cx', this.searchEngineId);
    url.searchParams.set('q', query);
    url.searchParams.set('num', '10');

    console.log('[GoogleSearch] Request URL (without key):', url.toString().replace(this.apiKey, 'REDACTED'));
    
    const response = await fetch(url.toString());
    
    if (!response.ok) {
      const error = await response.text();
      console.error('[GoogleSearch] API error:', error);
      console.error('[GoogleSearch] Search Engine ID format check:', this.searchEngineId.substring(0, 10) + '...');
      return [];
    }

    const data = await response.json() as any;
    
    return (data.items || []).map((item: any) => ({
      title: item.title,
      snippet: item.snippet,
      link: item.link,
      publishedDate: item.pagemap?.metatags?.[0]?.['article:published_time'] || null
    }));
  }

  private processResult(school: string, result: SearchResult): CoachingNewsResult | null {
    const text = `${result.title} ${result.snippet}`.toLowerCase();
    
    let news_type = 'general';
    let signal_strength = 3;
    let confidence_score = 0.3;
    
    if (HIRE_KEYWORDS.some(k => text.includes(k))) {
      news_type = 'hire';
      signal_strength = 9;
      confidence_score = 0.9;
    } else if (FIRE_KEYWORDS.some(k => text.includes(k))) {
      news_type = 'fire';
      signal_strength = 8;
      confidence_score = 0.8;
    } else if (RESIGN_KEYWORDS.some(k => text.includes(k))) {
      news_type = 'resignation';
      signal_strength = 7;
      confidence_score = 0.7;
    } else if (PROMOTE_KEYWORDS.some(k => text.includes(k))) {
      news_type = 'promotion';
      signal_strength = 6;
      confidence_score = 0.6;
    } else {
      return null;
    }

    let position: string | null = null;
    for (const [pos, keywords] of Object.entries(POSITION_KEYWORDS)) {
      if (keywords.some(k => text.includes(k))) {
        position = pos;
        break;
      }
    }

    const coach_name = this.extractCoachName(result.title);

    return {
      school,
      related_school: school,
      headline: result.title,
      summary: result.snippet,
      news_type,
      position,
      coach_name,
      source_url: result.link,
      published_at: result.publishedDate || new Date().toISOString(),
      signal_strength,
      confidence_score,
      source: 'google_search',
      division: 'FBS',
      scraped_at: new Date().toISOString()
    };
  }

  private extractCoachName(title: string): string | null {
    const patterns = [
      /(?:hire[sd]?|name[sd]?|fire[sd]?|promote[sd]?)\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/i,
      /([A-Z][a-z]+\s+[A-Z][a-z]+)\s+(?:as|hired|fired|named)/i
    ];
    
    for (const pattern of patterns) {
      const match = title.match(pattern);
      if (match) {
        return match[1];
      }
    }
    
    return null;
  }

  async processAllSchools(schools: string[]): Promise<Map<string, CoachingNewsResult[]>> {
    const results = new Map<string, CoachingNewsResult[]>();
    
    for (const school of schools) {
      console.log(`[GoogleSearch] Processing: ${school}`);
      const news = await this.searchCoachingNews(school);
      results.set(school, news);
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    return results;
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
      return (data.items || []).map((item: any) => ({
        title: item.title,
        snippet: item.snippet,
        link: item.link,
        publishedDate: item.pagemap?.metatags?.[0]?.['article:published_time'] || null
      }));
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

  async searchPortalNews(schoolName?: string, position?: string): Promise<SearchResult[]> {
    let query = 'college football transfer portal';
    if (schoolName) query += ` ${schoolName}`;
    if (position) query += ` ${position}`;
    
    return this.search(query, 10);
  }
}

export const googleSearchService = new GoogleSearchService();
export const googleSearch = googleSearchService;
