import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Layout from '@/components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  RefreshCw, Globe, AlertCircle, TrendingUp,
  Users, Briefcase, ExternalLink, Zap, Loader2
} from 'lucide-react';

export default function LiveNews() {
  const [division, setDivision] = useState<string>('all');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const { data: newsData, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['live-news', division],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (division !== 'all') params.set('division', division);
      params.set('limit', '50');
      
      const res = await fetch(`/api/news/live?${params}`, { credentials: 'include' });
      return res.json();
    },
    refetchInterval: autoRefresh ? 60000 : false,
  });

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

  const breakingNews = news.filter((n: any) => n.isBreaking).slice(0, 3);
  const regularNews = news.filter((n: any) => !n.isBreaking);

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-gray-900 to-gray-800 text-white py-6 px-6 rounded-xl">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Zap className="h-8 w-8 text-yellow-400" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse" />
              </div>
              <div>
                <h1 className="text-2xl font-bold font-heading">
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
                disabled={isFetching}
                className="text-white border-white hover:bg-white/10"
                data-testid="button-refresh-news"
              >
                {isFetching ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Refresh
              </Button>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
          <Card className="border-red-500 border-2 bg-red-50">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-5 w-5" />
                BREAKING NOW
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
            <div className="flex items-center justify-between flex-wrap gap-4">
              <CardTitle className="flex items-center gap-2">
                PORTAL INTEL FEED
              </CardTitle>
              
              <Tabs value={division} onValueChange={setDivision}>
                <TabsList>
                  <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
                  <TabsTrigger value="FBS" data-testid="tab-fbs">FBS</TabsTrigger>
                  <TabsTrigger value="FCS" data-testid="tab-fcs">FCS</TabsTrigger>
                  <TabsTrigger value="D2" data-testid="tab-d2">D2</TabsTrigger>
                  <TabsTrigger value="D3" data-testid="tab-d3">D3</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
                Loading live news...
              </div>
            ) : regularNews.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Globe className="h-8 w-8 mx-auto mb-2 opacity-50" />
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
    </Layout>
  );
}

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
        <p className="text-xs text-muted-foreground mb-2">Hot Schools</p>
        <div className="space-y-1">
          {schools.length === 0 ? (
            <p className="text-sm text-muted-foreground">No data yet</p>
          ) : (
            schools.slice(0, 3).map((school) => (
              <div key={school.name} className="flex items-center justify-between text-sm">
                <span>{school.name}</span>
                <Badge variant="secondary" className="text-xs">{school.count}</Badge>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function BreakingNewsItem({ item }: { item: any }) {
  return (
    <div className="flex items-start gap-3 p-3 bg-white rounded-lg border border-red-200" data-testid={`breaking-news-${item.id}`}>
      <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-medium">{item.title}</p>
        <p className="text-sm text-muted-foreground truncate">{item.content.slice(0, 150)}...</p>
        <div className="flex items-center gap-2 mt-2 flex-wrap">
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
  const XIcon = () => (
    <svg className="h-4 w-4 text-gray-600" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );

  const getSourceIcon = () => {
    if (item.type === 'tweet') return <XIcon />;
    return <Globe className="h-4 w-4 text-gray-400" />;
  };
  
  const getDivisionColor = (div: string) => {
    const colors: Record<string, string> = {
      'FBS': 'bg-amber-100 text-amber-700',
      'FCS': 'bg-blue-100 text-blue-700',
      'D2': 'bg-green-100 text-green-700',
      'D3': 'bg-purple-100 text-purple-700',
    };
    return colors[div] || 'bg-gray-100 text-gray-700';
  };
  
  return (
    <div className="flex items-start gap-3 p-4 border rounded-lg hover:bg-gray-50 transition-colors" data-testid={`news-item-${item.id}`}>
      <div className="shrink-0 mt-0.5">{getSourceIcon()}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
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
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-7 text-xs" 
            onClick={() => window.open(item.sourceUrl, '_blank')}
          >
            <ExternalLink className="h-3 w-3 mr-1" />
            View Source
          </Button>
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
