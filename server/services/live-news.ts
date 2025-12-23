import { googleSearch } from './google-search';

interface NewsItem {
  id: string;
  type: 'tweet' | 'article' | 'portal_entry' | 'coaching_change';
  source: string;
  sourceHandle?: string;
  sourceUrl: string;
  title: string;
  content: string;
  division?: string;
  school?: string;
  player?: string;
  position?: string;
  timestamp: Date;
  isBreaking: boolean;
  confidence: number;
}

export class LiveNewsService {
  private cache: { news: NewsItem[]; timestamp: number } | null = null;
  private cacheTimeout = 60000; // 1 minute

  async fetchLiveNews(options?: {
    division?: string;
    limit?: number;
  }): Promise<NewsItem[]> {
    const { division, limit = 50 } = options || {};
    
    // Check cache
    if (this.cache && Date.now() - this.cache.timestamp < this.cacheTimeout) {
      let news = this.cache.news;
      if (division && division !== 'all') {
        news = news.filter(n => n.division === division);
      }
      return news.slice(0, limit);
    }
    
    const allNews: NewsItem[] = [];
    
    // 1. Fetch from Twitter API (portal keywords)
    const twitterNews = await this.fetchTwitterPortalNews(division);
    allNews.push(...twitterNews);
    
    // 2. Fetch from Google Search (recent articles)
    const googleNews = await this.fetchGooglePortalNews(division);
    allNews.push(...googleNews);
    
    // 3. Fetch coaching changes
    const coachingNews = await this.fetchCoachingNews();
    allNews.push(...coachingNews);
    
    // Sort by timestamp (newest first)
    allNews.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    
    // Deduplicate similar items
    const dedupedNews = this.deduplicateNews(allNews);
    
    // Update cache
    this.cache = { news: dedupedNews, timestamp: Date.now() };
    
    let result = dedupedNews;
    if (division && division !== 'all') {
      result = result.filter(n => n.division === division);
    }
    
    return result.slice(0, limit);
  }

  async fetchTwitterPortalNews(division?: string): Promise<NewsItem[]> {
    const bearerToken = process.env.TWITTER_BEARER_TOKEN;
    if (!bearerToken) {
      console.warn('[LiveNews] Twitter bearer token not configured');
      return [];
    }

    const queries = [
      '"transfer portal" football -is:retweet',
      '"committed to" transfer portal -is:retweet',
    ];
    
    if (division === 'FCS') {
      queries.push('FCS transfer portal -is:retweet');
    } else if (division === 'D2') {
      queries.push('"Division II" transfer portal football -is:retweet');
    }
    
    const newsItems: NewsItem[] = [];
    
    for (const query of queries.slice(0, 1)) { // Limit API calls
      try {
        const response = await fetch(
          `https://api.twitter.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=20&tweet.fields=created_at,author_id,text&expansions=author_id&user.fields=name,username,verified`,
          {
            headers: {
              'Authorization': `Bearer ${bearerToken}`,
            },
          }
        );
        
        if (response.ok) {
          const data = await response.json();
          const users = data.includes?.users || [];
          
          for (const tweet of data.data || []) {
            const author = users.find((u: any) => u.id === tweet.author_id);
            
            newsItems.push({
              id: `twitter-${tweet.id}`,
              type: 'tweet',
              source: 'Twitter',
              sourceHandle: author?.username,
              sourceUrl: `https://twitter.com/${author?.username}/status/${tweet.id}`,
              title: this.extractTitle(tweet.text),
              content: tweet.text,
              division: this.detectDivision(tweet.text),
              school: this.extractSchool(tweet.text),
              player: this.extractPlayer(tweet.text),
              position: this.extractPosition(tweet.text),
              timestamp: new Date(tweet.created_at),
              isBreaking: this.isBreaking(tweet.text),
              confidence: author?.verified ? 0.9 : 0.7,
            });
          }
        } else {
          console.error('[LiveNews] Twitter API error:', response.status);
        }
      } catch (error) {
        console.error('[LiveNews] Twitter fetch error:', error);
      }
    }
    
    return newsItems;
  }

  async fetchGooglePortalNews(division?: string): Promise<NewsItem[]> {
    const newsItems: NewsItem[] = [];
    
    const queries = [
      'college football transfer portal news today',
      'college football coaching hire 2025',
    ];
    
    if (division && division !== 'all') {
      queries.push(`${division} football transfer portal`);
    }
    
    for (const query of queries.slice(0, 2)) { // Limit API calls
      try {
        const results = await googleSearch.search(query, 10);
        
        for (const result of results) {
          if (this.isRelevantNewsSource(result.link)) {
            newsItems.push({
              id: `google-${Buffer.from(result.link).toString('base64').slice(0, 20)}`,
              type: 'article',
              source: this.extractDomain(result.link),
              sourceUrl: result.link,
              title: result.title,
              content: result.snippet,
              division: this.detectDivision(result.title + result.snippet),
              timestamp: this.estimateArticleTime(result.snippet),
              isBreaking: result.title.toLowerCase().includes('breaking'),
              confidence: 0.8,
            });
          }
        }
      } catch (error) {
        console.error('[LiveNews] Google fetch error:', error);
      }
    }
    
    return newsItems;
  }

  async fetchCoachingNews(): Promise<NewsItem[]> {
    try {
      const results = await googleSearch.searchCoachingNews();
      
      return results.slice(0, 5).map(result => ({
        id: `coaching-${Buffer.from(result.link).toString('base64').slice(0, 20)}`,
        type: 'coaching_change' as const,
        source: this.extractDomain(result.link),
        sourceUrl: result.link,
        title: result.title,
        content: result.snippet,
        division: this.detectDivision(result.title + result.snippet),
        timestamp: this.estimateArticleTime(result.snippet),
        isBreaking: result.title.toLowerCase().includes('hire') || result.title.toLowerCase().includes('fired'),
        confidence: 0.75,
      }));
    } catch (error) {
      console.error('[LiveNews] Coaching news fetch error:', error);
      return [];
    }
  }

  async getLiveStats(): Promise<{
    portalEntriesToday: number;
    commitmentsToday: number;
    coachChangesToday: number;
    hotSchools: { name: string; count: number }[];
  }> {
    const news = await this.fetchLiveNews({ limit: 100 });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const todayNews = news.filter(n => new Date(n.timestamp) >= today);
    
    const portalEntries = todayNews.filter(n => 
      n.content.toLowerCase().includes('enter') && n.content.toLowerCase().includes('portal')
    ).length;
    
    const commitments = todayNews.filter(n =>
      n.content.toLowerCase().includes('commit')
    ).length;
    
    const coachChanges = todayNews.filter(n =>
      n.type === 'coaching_change' || n.content.toLowerCase().includes('hire') || n.content.toLowerCase().includes('fired')
    ).length;
    
    const schoolCounts: Record<string, number> = {};
    for (const item of todayNews) {
      if (item.school) {
        schoolCounts[item.school] = (schoolCounts[item.school] || 0) + 1;
      }
    }
    
    const hotSchools = Object.entries(schoolCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    
    return {
      portalEntriesToday: portalEntries,
      commitmentsToday: commitments,
      coachChangesToday: coachChanges,
      hotSchools: hotSchools,
    };
  }

  private extractTitle(text: string): string {
    return text.split('\n')[0].slice(0, 100);
  }

  private detectDivision(text: string): string {
    const lower = text.toLowerCase();
    if (lower.includes('fbs') || lower.includes('power four') || lower.includes('sec ') || lower.includes('big ten') || lower.includes('big 12') || lower.includes('acc ')) return 'FBS';
    if (lower.includes('fcs') || lower.includes('championship subdivision')) return 'FCS';
    if (lower.includes('d2') || lower.includes('division ii') || lower.includes('dii')) return 'D2';
    if (lower.includes('d3') || lower.includes('division iii') || lower.includes('diii')) return 'D3';
    return 'FBS';
  }

  private extractSchool(text: string): string | undefined {
    const schools = [
      'Alabama', 'Ohio State', 'Georgia', 'Michigan', 'Texas', 'USC', 'LSU',
      'Oklahoma', 'Oregon', 'Penn State', 'Florida', 'Clemson', 'Notre Dame',
      'Tennessee', 'Miami', 'Colorado', 'Auburn', 'Arkansas', 'Wisconsin',
    ];
    for (const school of schools) {
      if (text.toLowerCase().includes(school.toLowerCase())) {
        return school;
      }
    }
    return undefined;
  }

  private extractPlayer(text: string): string | undefined {
    return undefined;
  }

  private extractPosition(text: string): string | undefined {
    const positions = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB', 'S', 'CB', 'K', 'P'];
    for (const pos of positions) {
      if (text.includes(` ${pos} `) || text.includes(`${pos}:`)) return pos;
    }
    return undefined;
  }

  private isBreaking(text: string): boolean {
    const lower = text.toLowerCase();
    return lower.includes('breaking') || lower.includes('just in') || lower.includes('🚨');
  }

  private isRelevantNewsSource(url: string): boolean {
    const relevantDomains = [
      'on3.com', '247sports.com', 'espn.com', 'cbssports.com', 
      'si.com', 'rivals.com', 'yahoo.com', 'foxsports.com',
      'ncaa.com', 'herosports.com', 'd2football.com', 'bleacherreport.com'
    ];
    return relevantDomains.some(domain => url.includes(domain));
  }

  private extractDomain(url: string): string {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return 'Unknown';
    }
  }

  private estimateArticleTime(snippet: string): Date {
    const lower = snippet.toLowerCase();
    const now = new Date();
    
    if (lower.includes('today') || lower.includes('just')) {
      return now;
    } else if (lower.includes('yesterday')) {
      return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    } else if (lower.includes('hour ago') || lower.includes('hours ago')) {
      const match = lower.match(/(\d+)\s*hours?\s*ago/);
      if (match) {
        return new Date(now.getTime() - parseInt(match[1]) * 60 * 60 * 1000);
      }
    }
    
    return new Date(now.getTime() - 2 * 60 * 60 * 1000);
  }

  private deduplicateNews(news: NewsItem[]): NewsItem[] {
    const seen = new Set<string>();
    return news.filter(item => {
      const key = item.title.toLowerCase().slice(0, 50);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}

export const liveNewsService = new LiveNewsService();
