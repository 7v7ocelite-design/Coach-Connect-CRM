import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { ExternalLink, RefreshCw, Twitter } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface Tweet {
  id: string;
  authorUsername: string;
  content: string;
  tweetUrl: string;
  postedAt: string;
  isRelevant?: boolean;
}

interface TwitterFeedProps {
  title: string;
  icon?: React.ReactNode;
  bgColor?: string;
  accounts?: string[];
  division?: 'FBS' | 'FCS' | 'D2' | 'D3' | 'all';
  limit?: number;
}

const FBS_ACCOUNTS = ['On3Transfers', 'RivalsPortal', 'TomVH', 'MattZenitz', 'Bruce_Feldman', 'PeteThamel', 'Brett_McMurphy', 'CFaborsky'];
const FCS_ACCOUNTS = ['FCS_Football', 'FCSNationRadio', 'Craig_Haley'];
const D2D3_ACCOUNTS = ['D2Football', 'D3football', 'NCAA_D2FB'];

export default function TwitterFeed({ 
  title, 
  icon, 
  bgColor = 'bg-blue-600',
  accounts,
  division = 'all',
  limit = 10 
}: TwitterFeedProps) {
  
  const getAccountsForDivision = () => {
    if (accounts) return accounts;
    switch (division) {
      case 'FBS': return FBS_ACCOUNTS;
      case 'FCS': return FCS_ACCOUNTS;
      case 'D2':
      case 'D3': return D2D3_ACCOUNTS;
      default: return undefined;
    }
  };

  const filterAccounts = getAccountsForDivision();

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['twitter-feed', division, limit],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: limit.toString() });
      if (filterAccounts) {
        params.append('accounts', filterAccounts.join(','));
      }
      const res = await fetch(`/api/twitter/feed?${params}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch tweets');
      return res.json();
    },
    refetchInterval: 60000,
    staleTime: 30000,
  });

  const tweets: Tweet[] = data?.tweets || [];

  return (
    <Card className="overflow-hidden" data-testid={`twitter-feed-${division}`}>
      <CardHeader className={`${bgColor} text-white py-3 px-4`}>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            {icon || <Twitter className="h-4 w-4" />}
            {title}
          </CardTitle>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-white hover:bg-white/20 h-7 px-2"
            data-testid={`button-refresh-${division}`}
          >
            <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0 max-h-80 overflow-y-auto">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            <p>Failed to load tweets</p>
            <Button variant="link" size="sm" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : tweets.length === 0 ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            <Twitter className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No tweets yet</p>
            <p className="text-xs mt-1">Fetch tweets from Admin Intel tab first</p>
          </div>
        ) : (
          <div className="divide-y">
            {tweets.map((tweet) => (
              <div key={tweet.id} className="p-3 hover:bg-muted/50 transition-colors" data-testid={`tweet-${tweet.id}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-sm text-blue-600">
                        @{tweet.authorUsername}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {tweet.postedAt && !isNaN(new Date(tweet.postedAt).getTime())
                          ? formatDistanceToNow(new Date(tweet.postedAt), { addSuffix: true })
                          : 'Recently'}
                      </span>
                    </div>
                    <p className="text-sm text-foreground line-clamp-3">
                      {tweet.content}
                    </p>
                    {tweet.isRelevant && (
                      <Badge variant="secondary" className="mt-1 text-xs">
                        Coaching Intel
                      </Badge>
                    )}
                  </div>
                  <a 
                    href={tweet.tweetUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-blue-600 flex-shrink-0"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
