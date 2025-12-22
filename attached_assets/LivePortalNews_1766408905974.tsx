// client/src/pages/LivePortalNews.tsx (or wherever your news page is)
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { RefreshCw, ExternalLink, ChevronUp, ChevronDown, Newspaper, Twitter } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import TwitterFeed from '@/components/TwitterFeed';
import CoachingCarousel from '@/components/CoachingCarousel';

// Division icons (customize as needed)
const DivisionIcon = ({ division }: { division: string }) => {
  switch (division) {
    case 'FBS': return <span className="text-lg">🏈</span>;
    case 'FCS': return <span className="text-lg">🏟️</span>;
    case 'D2': return <Badge className="bg-purple-600 text-xs">D2</Badge>;
    case 'D3': return <Badge className="bg-amber-600 text-xs">D3</Badge>;
    default: return null;
  }
};

export default function LivePortalNews() {
  const [isHeadlinesExpanded, setIsHeadlinesExpanded] = useState(true);

  // Fetch portal stats
  const { data: stats } = useQuery({
    queryKey: ['portal-stats'],
    queryFn: async () => {
      const res = await fetch('/api/portal-stats', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 60000,
  });

  // Fetch external articles (if you have an articles endpoint)
  const { data: articlesData, isLoading: articlesLoading, refetch: refetchArticles, isFetching } = useQuery({
    queryKey: ['portal-articles'],
    queryFn: async () => {
      const res = await fetch('/api/news?limit=20', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 120000,
  });

  const articles = articlesData?.news || [];
  const articleCount = articles.length;
  const lastUpdated = new Date();

  return (
    <div className="container mx-auto p-4 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 bg-red-500 rounded-full flex items-center justify-center">
          <span className="text-2xl">🔴</span>
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">LIVE PORTAL NEWS</h1>
          <p className="text-sm text-muted-foreground">
            {articleCount} articles • Updated {formatDistanceToNow(lastUpdated, { addSuffix: true })}
          </p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Headlines */}
        <div className="lg:col-span-2 space-y-4">
          {/* Latest Headlines Card */}
          <Card>
            <CardHeader className="bg-slate-900 text-white py-3 px-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Newspaper className="h-4 w-4" />
                  <span className="font-bold">LATEST HEADLINES</span>
                  <Badge className="bg-red-500">LIVE</Badge>
                  <span className="text-sm text-slate-300">{articleCount} articles</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => refetchArticles()}
                    disabled={isFetching}
                    className="text-white hover:bg-white/20"
                  >
                    <RefreshCw className={`h-4 w-4 mr-1 ${isFetching ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsHeadlinesExpanded(!isHeadlinesExpanded)}
                    className="text-white hover:bg-white/20"
                  >
                    {isHeadlinesExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </CardHeader>
            {isHeadlinesExpanded && (
              <CardContent className="p-0 max-h-[500px] overflow-y-auto">
                {articlesLoading ? (
                  <div className="p-4 space-y-4">
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-full" />
                      </div>
                    ))}
                  </div>
                ) : articles.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    <Newspaper className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No articles yet</p>
                    <p className="text-sm">News will appear as it's published</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {articles.map((article: any) => (
                      <div 
                        key={article.id} 
                        className="p-4 hover:bg-muted/50 transition-colors cursor-pointer flex items-start gap-3"
                      >
                        <div className="flex-shrink-0 mt-1">
                          <DivisionIcon division={article.newsType === 'hire' ? 'FBS' : 'FCS'} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="outline" className="text-xs">
                              {article.newsType || 'News'}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {article.publishedAt ? format(new Date(article.publishedAt), 'M/d/yyyy') : ''}
                            </span>
                          </div>
                          <h3 className="font-semibold text-sm hover:text-blue-600 transition-colors">
                            {article.headline}
                          </h3>
                          {article.summary && (
                            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                              {article.summary}
                            </p>
                          )}
                        </div>
                        <ChevronDown className="h-4 w-4 text-muted-foreground rotate-[-90deg]" />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        </div>

        {/* Right Column - Twitter Feeds */}
        <div className="space-y-4">
          {/* FBS Portal Updates */}
          <TwitterFeed 
            title="FBS PORTAL UPDATES"
            bgColor="bg-blue-600"
            division="FBS"
            icon={<span>🏈</span>}
            limit={10}
          />

          {/* FCS Portal Updates */}
          <TwitterFeed 
            title="FCS PORTAL UPDATES"
            bgColor="bg-green-600"
            division="FCS"
            icon={<span>🏟️</span>}
            limit={10}
          />

          {/* D2/D3 Updates */}
          <TwitterFeed 
            title="D2/D3 UPDATES"
            bgColor="bg-purple-600"
            division="D2"
            icon={<><Badge className="bg-purple-800 text-xs mr-1">D2</Badge><Badge className="bg-amber-600 text-xs">D3</Badge></>}
            limit={10}
          />
        </div>
      </div>

      {/* Coaching Carousel - Full Width */}
      <CoachingCarousel limit={15} />
    </div>
  );
}
