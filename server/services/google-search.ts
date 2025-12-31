interface SearchResult {
  title: string;
  link: string;
  snippet: string;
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
  headline: string;
  snippet: string;
  news_type: 'hire' | 'fire' | 'resignation' | 'promotion' | 'rumor';
  position_affected: string | null;
  coach_name: string | null;
  source_url: string;
  published_at: string | null;
  signal_strength: number;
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

  async searchCoachingNewsEnhanced(school: string): Promise<CoachingNewsResult[]> {
    if (!this.isConfigured()) {
      console.error('[GoogleSearch] Not configured for enhanced news search');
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
        const url = new URL(this.baseUrl);
        url.searchParams.set('key', this.apiKey);
        url.searchParams.set('cx', this.searchEngineId);
        url.searchParams.set('q', query);
        url.searchParams.set('num', '10');
        url.searchParams.set('dateRestrict', 'd7');
        url.searchParams.set('sort', 'date');

        const response = await fetch(url.toString());
        
        if (!response.ok) {
          continue;
        }

        const data: GoogleSearchResponse = await response.json();
        const searchResults: SearchResult[] = (data.items || []).map((item: any) => ({
          title: item.title,
          snippet: item.snippet,
          link: item.link,
          publishedDate: item.pagemap?.metatags?.[0]?.['article:published_time'] || null
        }));
        
        for (const result of searchResults) {
          const processed = this.processNewsResult(school, result);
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

  private processNewsResult(school: string, result: SearchResult): CoachingNewsResult | null {
    const text = `${result.title} ${result.snippet}`.toLowerCase();
    
    let news_type: CoachingNewsResult['news_type'] = 'rumor';
    let signal_strength = 3;
    
    if (HIRE_KEYWORDS.some(k => text.includes(k))) {
      news_type = 'hire';
      signal_strength = 9;
    } else if (FIRE_KEYWORDS.some(k => text.includes(k))) {
      news_type = 'fire';
      signal_strength = 8;
    } else if (RESIGN_KEYWORDS.some(k => text.includes(k))) {
      news_type = 'resignation';
      signal_strength = 7;
    } else if (PROMOTE_KEYWORDS.some(k => text.includes(k))) {
      news_type = 'promotion';
      signal_strength = 6;
    } else {
      return null;
    }

    let position_affected: string | null = null;
    for (const [position, keywords] of Object.entries(POSITION_KEYWORDS)) {
      if (keywords.some(k => text.includes(k))) {
        position_affected = position;
        break;
      }
    }

    const coach_name = this.extractCoachName(result.title);

    return {
      school,
      headline: result.title,
      snippet: result.snippet,
      news_type,
      position_affected,
      coach_name,
      source_url: result.link,
      published_at: result.publishedDate || new Date().toISOString(),
      signal_strength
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
      const news = await this.searchCoachingNewsEnhanced(school);
      results.set(school, news);
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    return results;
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
export const googleSearchService = googleSearch;
