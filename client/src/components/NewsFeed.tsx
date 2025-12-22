import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow } from 'date-fns';
import { ArrowRight, TrendingUp, UserMinus, UserPlus, Award, Newspaper, CheckCircle } from 'lucide-react';

interface NewsItem {
  id: string;
  headline: string;
  summary: string;
  newsType: string;
  fromSchool?: string;
  toSchool?: string;
  position?: string;
  isVerified: boolean;
  publishedAt: string;
}

const newsTypeConfig: Record<string, { icon: any; color: string; label: string }> = {
  hire: { icon: UserPlus, color: 'bg-green-100 text-green-800', label: 'Hire' },
  departure: { icon: UserMinus, color: 'bg-orange-100 text-orange-800', label: 'Departure' },
  transfer: { icon: ArrowRight, color: 'bg-blue-100 text-blue-800', label: 'Transfer' },
  promotion: { icon: Award, color: 'bg-purple-100 text-purple-800', label: 'Promotion' },
  general: { icon: Newspaper, color: 'bg-gray-100 text-gray-800', label: 'News' },
};

interface NewsFeedProps {
  limit?: number;
  type?: string;
  school?: string;
}

export default function NewsFeed({ limit = 10, type, school }: NewsFeedProps) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['news', type, school, limit],
    queryFn: async () => {
      let url = '/api/news';
      if (type) {
        url = `/api/news/type/${type}`;
      } else if (school) {
        url = `/api/news/school/${encodeURIComponent(school)}`;
      } else {
        url = `/api/news?limit=${limit}`;
      }
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch news');
      return res.json();
    },
    refetchInterval: 60000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4" data-testid="news-feed-loading">
        {[...Array(3)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-3 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-muted-foreground">
          <Newspaper className="h-12 w-12 mx-auto mb-2 opacity-50" />
          <p>Unable to load news feed</p>
        </CardContent>
      </Card>
    );
  }

  const news: NewsItem[] = data?.news || [];

  if (news.length === 0) {
    return (
      <Card data-testid="news-feed-empty">
        <CardContent className="p-6 text-center text-muted-foreground">
          <Newspaper className="h-12 w-12 mx-auto mb-2 opacity-50" />
          <p>No coaching news yet. Check back soon!</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3" data-testid="news-feed">
      {news.map((item) => {
        const config = newsTypeConfig[item.newsType] || newsTypeConfig.general;
        const Icon = config.icon;
        
        return (
          <Card key={item.id} className="hover:shadow-md transition-shadow" data-testid={`news-item-${item.id}`}>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className={`p-2 rounded-lg ${config.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <Badge variant="outline" className={config.color}>
                      {config.label}
                    </Badge>
                    {item.isVerified && (
                      <Badge variant="secondary" className="text-xs bg-green-50 text-green-700">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Verified
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground ml-auto">
                      {formatDistanceToNow(new Date(item.publishedAt), { addSuffix: true })}
                    </span>
                  </div>
                  <h3 className="font-semibold text-sm mb-1">{item.headline}</h3>
                  {item.summary && (
                    <p className="text-sm text-muted-foreground line-clamp-2">{item.summary}</p>
                  )}
                  {(item.fromSchool || item.toSchool) && (
                    <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                      {item.fromSchool && <span>{item.fromSchool}</span>}
                      {item.fromSchool && item.toSchool && <ArrowRight className="h-3 w-3" />}
                      {item.toSchool && <span className="font-medium">{item.toSchool}</span>}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
