# LIVE PORTAL NEWS - COMPLETE OVERHAUL

## CURRENT PROBLEMS
- Static/old articles (2+ days old)
- Boring placeholder UI
- Not using Twitter API
- Not using Google Search API
- FCS Portal Updates shows "No tweets yet"
- No real-time feel

---

## THE VISION

Transform this into a **LIVE COMMAND CENTER** for portal news:

```
┌─────────────────────────────────────────────────────────────────────────┐
│ 🔴 LIVE PORTAL COMMAND CENTER                    Last updated: 2 min ago│
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌─────────────────────────────────────┐  ┌──────────────────────────┐ │
│  │ 🔥 BREAKING NOW                     │  │ 📊 TODAY'S NUMBERS       │ │
│  │                                     │  │                          │ │
│  │ [LIVE] QB John Smith enters portal  │  │ Portal Entries: 47       │ │
│  │ from Oklahoma - 3 min ago           │  │ Commitments: 12          │ │
│  │                                     │  │ Coach Changes: 3         │ │
│  │ [LIVE] Texas hires new OC from LSU  │  │                          │ │
│  │ - 15 min ago                        │  │ 🔥 Hot Schools:          │ │
│  │                                     │  │ Texas (5), USC (4)       │ │
│  └─────────────────────────────────────┘  └──────────────────────────┘ │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ 📰 PORTAL INTEL FEED                                    [Filter ▼]│  │
│  ├──────────────────────────────────────────────────────────────────┤  │
│  │                                                                   │  │
│  │ 🐦 @PeteThamel • 5 min ago                              [FBS] 🏈 │  │
│  │ Colorado DB John Slaughter plans to enter the transfer portal... │  │
│  │ [View Tweet] [Save Player] [View School]                         │  │
│  │                                                                   │  │
│  │ 🐦 @On3Transfers • 12 min ago                           [FCS] 🏈 │  │
│  │ BREAKING: 4-star WR commits to Alabama from the portal...        │  │
│  │ [View Tweet] [Save Player] [View School]                         │  │
│  │                                                                   │  │
│  │ 📰 Google News • 20 min ago                             [D2] 🏈  │  │
│  │ Ferris State tops final DII Power 10 rankings...                 │  │
│  │ [Read Article] [View School]                                     │  │
│  │                                                                   │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                         │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────┐ │
│  │ 🏈 FBS ACTIVITY     │  │ 🏈 FCS ACTIVITY     │  │ 🏈 D2/D3        │ │
│  │ 23 new entries      │  │ 15 new entries      │  │ 9 new entries   │ │
│  │ [View All →]        │  │ [View All →]        │  │ [View All →]    │ │
│  └─────────────────────┘  └─────────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## IMPLEMENTATION

### 1. Create Live News Service

```typescript
// server/services/live-news.ts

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
  
  /**
   * Fetch latest portal news from all sources
   */
  async fetchLiveNews(options?: {
    division?: string;
    limit?: number;
  }): Promise<NewsItem[]> {
    const { division, limit = 50 } = options || {};
    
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
    
    return dedupedNews.slice(0, limit);
  }

  /**
   * Fetch portal news from Twitter
   */
  async fetchTwitterPortalNews(division?: string): Promise<NewsItem[]> {
    const queries = [
      '"entered the portal" OR "transfer portal" football -is:retweet',
      '"committed to" transfer portal football -is:retweet',
      'college football portal "breaking" -is:retweet',
    ];
    
    // Add division-specific queries
    if (division === 'FCS') {
      queries.push('FCS transfer portal -is:retweet');
    } else if (division === 'D2') {
      queries.push('"Division II" OR "D2" transfer portal football -is:retweet');
    }
    
    const newsItems: NewsItem[] = [];
    
    for (const query of queries) {
      try {
        // Use Twitter API to search
        const response = await fetch(
          `https://api.twitter.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=20&tweet.fields=created_at,author_id,text&expansions=author_id&user.fields=name,username,verified`,
          {
            headers: {
              'Authorization': `Bearer ${process.env.TWITTER_BEARER_TOKEN}`,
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
        }
      } catch (error) {
        console.error('[LiveNews] Twitter fetch error:', error);
      }
    }
    
    return newsItems;
  }

  /**
   * Fetch portal news from Google Search
   */
  async fetchGooglePortalNews(division?: string): Promise<NewsItem[]> {
    const newsItems: NewsItem[] = [];
    
    // Search queries
    const queries = [
      'college football transfer portal news today',
      'college football coaching hire 2025',
    ];
    
    if (division) {
      queries.push(`${division} football transfer portal`);
    }
    
    for (const query of queries) {
      try {
        const results = await googleSearch.search(query, 10);
        
        for (const result of results) {
          // Filter for relevant news sources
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

  /**
   * Fetch coaching change news
   */
  async fetchCoachingNews(): Promise<NewsItem[]> {
    const results = await googleSearch.searchCoachingNews();
    
    return results.map(result => ({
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
  }

  /**
   * Get live stats for dashboard
   */
  async getLiveStats(): Promise<{
    portalEntriesToday: number;
    commitmentsToday: number;
    coachChangesToday: number;
    hotSchools: { name: string; count: number }[];
  }> {
    const news = await this.fetchLiveNews({ limit: 100 });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const todayNews = news.filter(n => n.timestamp >= today);
    
    // Count by type
    const portalEntries = todayNews.filter(n => 
      n.content.toLowerCase().includes('enter') && n.content.toLowerCase().includes('portal')
    ).length;
    
    const commitments = todayNews.filter(n =>
      n.content.toLowerCase().includes('commit')
    ).length;
    
    const coachChanges = todayNews.filter(n =>
      n.type === 'coaching_change' || n.content.toLowerCase().includes('hire') || n.content.toLowerCase().includes('fired')
    ).length;
    
    // Find hot schools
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
      hotSchools,
    };
  }

  // Helper methods
  private extractTitle(text: string): string {
    return text.split('\n')[0].slice(0, 100);
  }

  private detectDivision(text: string): string {
    const lower = text.toLowerCase();
    if (lower.includes('fbs') || lower.includes('power four') || lower.includes('sec') || lower.includes('big ten')) return 'FBS';
    if (lower.includes('fcs') || lower.includes('championship subdivision')) return 'FCS';
    if (lower.includes('d2') || lower.includes('division ii') || lower.includes('dii')) return 'D2';
    if (lower.includes('d3') || lower.includes('division iii') || lower.includes('diii')) return 'D3';
    return 'FBS'; // Default
  }

  private extractSchool(text: string): string | undefined {
    // Would need a list of school names to match against
    // For now, return undefined
    return undefined;
  }

  private extractPlayer(text: string): string | undefined {
    // Extract names mentioned
    return undefined;
  }

  private extractPosition(text: string): string | undefined {
    const positions = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB', 'S', 'CB', 'K', 'P'];
    for (const pos of positions) {
      if (text.includes(pos)) return pos;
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
      'ncaa.com', 'herosports.com', 'd2football.com'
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
    // Try to extract time indicators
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
    
    // Default to recent
    return new Date(now.getTime() - 2 * 60 * 60 * 1000);
  }

  private deduplicateNews(news: NewsItem[]): NewsItem[] {
    const seen = new Set<string>();
    return news.filter(item => {
      // Create a key based on content similarity
      const key = item.title.toLowerCase().slice(0, 50);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}

export const liveNewsService = new LiveNewsService();
```

---

### 2. API Routes for Live News

```typescript
// Add to server/routes.ts

import { liveNewsService } from './services/live-news';

// Get live news feed
app.get('/api/news/live', async (req, res) => {
  const { division, limit } = req.query;
  
  try {
    const news = await liveNewsService.fetchLiveNews({
      division: division as string,
      limit: limit ? parseInt(limit as string) : 50,
    });
    
    res.json({ success: true, news });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get live stats
app.get('/api/news/stats', async (req, res) => {
  try {
    const stats = await liveNewsService.getLiveStats();
    res.json({ success: true, stats });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Refresh news (force fetch)
app.post('/api/news/refresh', async (req, res) => {
  try {
    const news = await liveNewsService.fetchLiveNews({ limit: 100 });
    res.json({ success: true, count: news.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});
```

---

### 3. New Live News Dashboard Component

```tsx
// client/src/pages/LiveNews.tsx

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  RefreshCw, Twitter, Globe, AlertCircle, TrendingUp,
  Users, Briefcase, ExternalLink, Filter, Zap
} from 'lucide-react';

export default function LiveNews() {
  const [division, setDivision] = useState<string>('all');
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Fetch live news
  const { data: newsData, isLoading, refetch } = useQuery({
    queryKey: ['live-news', division],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (division !== 'all') params.set('division', division);
      params.set('limit', '50');
      
      const res = await fetch(`/api/news/live?${params}`, { credentials: 'include' });
      return res.json();
    },
    refetchInterval: autoRefresh ? 60000 : false, // Refresh every minute
  });

  // Fetch live stats
  const { data: statsData } = useQuery({
    queryKey: ['live-stats'],
    queryFn: async () => {
      const res = await fetch('/api/news/stats', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: autoRefresh ? 60000 : false,
  });

  const news = newsData?.news || [];
  const stats = statsData?.stats || {};

  // Separate breaking news
  const breakingNews = news.filter((n: any) => n.isBreaking).slice(0, 3);
  const regularNews = news.filter((n: any) => !n.isBreaking);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 text-white py-6 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Zap className="h-8 w-8 text-yellow-400" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse" />
              </div>
              <div>
                <h1 className="text-2xl font-bold" style={{ fontFamily: 'Bebas Neue' }}>
                  LIVE PORTAL COMMAND CENTER
                </h1>
                <p className="text-gray-400 text-sm">
                  Real-time transfer portal & coaching news
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="text-green-400 border-green-400">
                <span className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse" />
                LIVE
              </Badge>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => refetch()}
                className="text-white border-white hover:bg-white/10"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard 
            title="Portal Entries Today"
            value={stats.portalEntriesToday || 0}
            icon={<Users className="h-5 w-5" />}
            color="blue"
          />
          <StatCard 
            title="Commitments Today"
            value={stats.commitmentsToday || 0}
            icon={<TrendingUp className="h-5 w-5" />}
            color="green"
          />
          <StatCard 
            title="Coach Changes"
            value={stats.coachChangesToday || 0}
            icon={<Briefcase className="h-5 w-5" />}
            color="orange"
          />
          <HotSchoolsCard schools={stats.hotSchools || []} />
        </div>

        {/* Breaking News Section */}
        {breakingNews.length > 0 && (
          <Card className="mb-6 border-red-500 border-2 bg-red-50">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-5 w-5" />
                🚨 BREAKING NOW
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {breakingNews.map((item: any) => (
                  <BreakingNewsItem key={item.id} item={item} />
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Main Feed with Filters */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                📰 PORTAL INTEL FEED
              </CardTitle>
              
              {/* Division Filter */}
              <Tabs value={division} onValueChange={setDivision}>
                <TabsList>
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="FBS">FBS</TabsTrigger>
                  <TabsTrigger value="FCS">FCS</TabsTrigger>
                  <TabsTrigger value="D2">D2</TabsTrigger>
                  <TabsTrigger value="D3">D3</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">
                Loading live news...
              </div>
            ) : regularNews.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No news found. Try refreshing.
              </div>
            ) : (
              <div className="space-y-4">
                {regularNews.map((item: any) => (
                  <NewsItem key={item.id} item={item} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Sub-components
function StatCard({ title, value, icon, color }: any) {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    green: 'bg-green-50 text-green-600 border-green-200',
    orange: 'bg-orange-50 text-orange-600 border-orange-200',
  };
  
  return (
    <Card className={`${colorClasses[color]} border`}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold">{value}</p>
          </div>
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}

function HotSchoolsCard({ schools }: { schools: { name: string; count: number }[] }) {
  return (
    <Card className="bg-yellow-50 text-yellow-700 border-yellow-200 border">
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground mb-2">🔥 Hot Schools</p>
        <div className="space-y-1">
          {schools.slice(0, 3).map((school, i) => (
            <div key={school.name} className="flex items-center justify-between text-sm">
              <span>{school.name}</span>
              <Badge variant="secondary" className="text-xs">{school.count}</Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function BreakingNewsItem({ item }: { item: any }) {
  return (
    <div className="flex items-start gap-3 p-3 bg-white rounded-lg border border-red-200">
      <AlertCircle className="h-5 w-5 text-red-500 mt-0.5" />
      <div className="flex-1">
        <p className="font-medium">{item.title}</p>
        <p className="text-sm text-muted-foreground">{item.content.slice(0, 150)}...</p>
        <div className="flex items-center gap-2 mt-2">
          {item.sourceHandle && (
            <Badge variant="outline" className="text-xs">
              @{item.sourceHandle}
            </Badge>
          )}
          <span className="text-xs text-muted-foreground">
            {formatTimeAgo(item.timestamp)}
          </span>
        </div>
      </div>
      <Button variant="ghost" size="sm" onClick={() => window.open(item.sourceUrl, '_blank')}>
        <ExternalLink className="h-4 w-4" />
      </Button>
    </div>
  );
}

function NewsItem({ item }: { item: any }) {
  const getSourceIcon = () => {
    if (item.type === 'tweet') return <Twitter className="h-4 w-4 text-blue-400" />;
    return <Globe className="h-4 w-4 text-gray-400" />;
  };
  
  const getDivisionColor = (div: string) => {
    const colors: Record<string, string> = {
      'FBS': 'bg-yellow-100 text-yellow-700',
      'FCS': 'bg-blue-100 text-blue-700',
      'D2': 'bg-green-100 text-green-700',
      'D3': 'bg-purple-100 text-purple-700',
    };
    return colors[div] || 'bg-gray-100 text-gray-700';
  };
  
  return (
    <div className="flex items-start gap-3 p-4 border rounded-lg hover:bg-gray-50 transition-colors">
      {getSourceIcon()}
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-medium text-sm">{item.sourceHandle ? `@${item.sourceHandle}` : item.source}</span>
          <span className="text-xs text-muted-foreground">•</span>
          <span className="text-xs text-muted-foreground">{formatTimeAgo(item.timestamp)}</span>
          {item.division && (
            <Badge className={`text-xs ${getDivisionColor(item.division)}`}>
              {item.division}
            </Badge>
          )}
        </div>
        <p className="text-sm">{item.content}</p>
        <div className="flex items-center gap-2 mt-2">
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => window.open(item.sourceUrl, '_blank')}>
            <ExternalLink className="h-3 w-3 mr-1" />
            View Source
          </Button>
          {item.school && (
            <Button variant="ghost" size="sm" className="h-7 text-xs">
              View School
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function formatTimeAgo(timestamp: string | Date): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
  return `${Math.floor(diffMins / 1440)}d ago`;
}
```

---

## SUMMARY

| Feature | Before | After |
|---------|--------|-------|
| News Source | Static placeholder | Live Twitter + Google |
| Update Frequency | Manual/never | Auto every 60 seconds |
| Breaking News | None | Highlighted section |
| Stats | None | Live counts (entries, commits, changes) |
| Division Filter | None | FBS/FCS/D2/D3 tabs |
| UI | Basic list | Command center design |
| Hot Schools | None | Trending schools widget |

---

Give this to Replit AI to transform the Live Portal News page!
