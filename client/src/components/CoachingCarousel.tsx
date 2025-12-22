import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowRight, TrendingUp, UserMinus, UserPlus, Award, Zap } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface CarouselItem {
  id: string;
  type: 'intel' | 'news';
  headline: string;
  subtext?: string;
  source: string;
  timestamp: string;
  confidence?: number;
  newsType?: string;
}

const typeConfig: Record<string, { icon: any; color: string }> = {
  hire: { icon: UserPlus, color: 'text-green-600 bg-green-100' },
  departure: { icon: UserMinus, color: 'text-orange-600 bg-orange-100' },
  transfer: { icon: ArrowRight, color: 'text-blue-600 bg-blue-100' },
  coach_move: { icon: ArrowRight, color: 'text-blue-600 bg-blue-100' },
  promotion: { icon: Award, color: 'text-purple-600 bg-purple-100' },
  intel: { icon: Zap, color: 'text-yellow-600 bg-yellow-100' },
  news: { icon: TrendingUp, color: 'text-gray-600 bg-gray-100' },
};

export default function CoachingCarousel({ limit = 10 }: { limit?: number }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['coaching-carousel', limit],
    queryFn: async () => {
      const res = await fetch(`/api/coaching-carousel?limit=${limit}`, { 
        credentials: 'include' 
      });
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
    refetchInterval: 30000,
  });

  const items: CarouselItem[] = data?.items || [];

  if (isLoading) {
    return (
      <Card className="bg-gradient-to-r from-orange-500 to-red-500" data-testid="coaching-carousel-loading">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-white font-bold font-heading">COACHING CAROUSEL</span>
            <Badge className="bg-red-600 text-white animate-pulse">LIVE</Badge>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex-shrink-0 w-64 bg-white/90 rounded-lg p-3">
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || items.length === 0) {
    return (
      <Card className="bg-gradient-to-r from-orange-500 to-red-500" data-testid="coaching-carousel-empty">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-white font-bold font-heading">COACHING CAROUSEL</span>
            <Badge variant="secondary">BREAKING NEWS</Badge>
          </div>
          <p className="text-white/80 text-sm">
            Live coaching hires, fires, and staff changes across all divisions
          </p>
          <div className="mt-3 text-white/60 text-xs">
            {error ? 'Unable to load updates' : 'No coaching changes yet - approve intel from Admin to populate'}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-r from-orange-500 to-red-500 overflow-hidden" data-testid="coaching-carousel">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-white font-bold text-lg font-heading">COACHING CAROUSEL</span>
          <Badge className="bg-red-600 text-white animate-pulse">BREAKING NEWS</Badge>
          <span className="text-white/70 text-sm ml-auto">
            {items.length} updates
          </span>
        </div>
        <p className="text-white/80 text-sm mb-3">
          Live coaching hires, fires, and staff changes across all divisions
        </p>
        
        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-white/30">
          {items.map((item) => {
            const config = typeConfig[item.newsType || item.type] || typeConfig.news;
            const Icon = config.icon;
            
            return (
              <div 
                key={item.id} 
                className="flex-shrink-0 w-72 bg-white rounded-lg p-3 shadow-lg hover:shadow-xl transition-shadow"
                data-testid={`carousel-item-${item.id}`}
              >
                <div className="flex items-start gap-2">
                  <div className={`p-1.5 rounded ${config.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-gray-900 line-clamp-2">
                      {item.headline}
                    </p>
                    {item.subtext && (
                      <p className="text-xs text-gray-600 mt-1 line-clamp-1">
                        {item.subtext}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className="text-xs">
                        {item.source}
                      </Badge>
                      <span className="text-xs text-gray-400">
                        {item.timestamp && !isNaN(new Date(item.timestamp).getTime()) 
                          ? formatDistanceToNow(new Date(item.timestamp), { addSuffix: true }) 
                          : 'Recently'}
                      </span>
                    </div>
                    {item.confidence && (
                      <div className="mt-1">
                        <span className={`text-xs ${
                          item.confidence > 0.8 ? 'text-green-600' : 
                          item.confidence > 0.5 ? 'text-yellow-600' : 'text-red-600'
                        }`}>
                          {Math.round(item.confidence * 100)}% confidence
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
