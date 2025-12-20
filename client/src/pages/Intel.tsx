
import { useState } from "react";
import Layout from "@/components/Layout";
import ChatWidget from "@/components/ChatWidget";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  CalendarDays, 
  AlertTriangle, 
  CheckCircle2, 
  Info,
  ArrowRight,
  Newspaper,
  RefreshCw,
  ExternalLink
} from "lucide-react";
import { MOCK_CHANGES } from "@/lib/mockData";
import { useQuery } from "@tanstack/react-query";
import { format, differenceInDays, formatDistanceToNow } from "date-fns";

interface NewsArticle {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  logo: string;
  division: string;
  snippet: string;
}

interface NewsResponse {
  articles: NewsArticle[];
  byDivision: {
    fbs: NewsArticle[];
    fcs: NewsArticle[];
    d2: NewsArticle[];
    d3: NewsArticle[];
  };
  lastUpdated: string;
  totalFound: number;
  news?: any[];
}

export default function Intel() {
  const [activeDivision, setActiveDivision] = useState("all");
  const portalOpenDate = new Date("2026-01-02");
  const portalCloseDate = new Date("2026-01-15");
  const today = new Date();
  const daysUntilOpen = differenceInDays(portalOpenDate, today);
  const isPortalOpen = today >= portalOpenDate && today <= portalCloseDate;
  const isPortalClosed = today > portalCloseDate;

  const { data: newsData, isLoading: newsLoading, refetch: refetchNews, dataUpdatedAt } = useQuery<NewsResponse>({
    queryKey: ["portal-news"],
    queryFn: async () => {
      const res = await fetch("/api/portal-news");
      return res.json();
    },
    refetchInterval: 1000 * 60 * 60,
    staleTime: 1000 * 60 * 30,
  });

  const getArticlesToShow = (): NewsArticle[] => {
    if (!newsData) return [];
    if (activeDivision === "all") return newsData.articles || [];
    const divKey = activeDivision.toLowerCase() as keyof typeof newsData.byDivision;
    return newsData.byDivision?.[divKey] || [];
  };

  const articlesToShow = getArticlesToShow();

  const getDivisionColor = (division: string) => {
    switch (division) {
      case 'FBS': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'FCS': return 'bg-green-100 text-green-700 border-green-200';
      case 'D2': return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'D3': return 'bg-purple-100 text-purple-700 border-purple-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  return (
    <Layout>
      <div className="space-y-8 max-w-5xl mx-auto">
        <div className="text-center space-y-4 mb-12">
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 px-4 py-1">2025-2026 Cycle</Badge>
          <h1 className="text-5xl font-heading font-bold">Transfer Portal Intel</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Transfer Portal, Coaching Changes, NIL & Recruiting news across ALL divisions - FBS, FCS, D2, D3.
          </p>
        </div>

        {/* Status Banner */}
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20 rounded-xl p-6 flex items-center gap-6">
          <div className="h-16 w-16 bg-primary text-primary-foreground rounded-full flex items-center justify-center shrink-0">
            <CalendarDays className="h-8 w-8" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-foreground">Winter Window is Approaching</h3>
            <p className="text-muted-foreground mt-1">
              The unified transfer window opens <strong className="text-foreground">January 2, 2026</strong> and closes <strong className="text-foreground">January 16, 2026</strong>. 
              Be prepared for rapid movement.
            </p>
          </div>
          <div className="text-right hidden md:block">
            <div className="text-3xl font-heading font-bold text-primary">
              {isPortalOpen ? "OPEN" : isPortalClosed ? "CLOSED" : `${daysUntilOpen} DAYS`}
            </div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">
              {isPortalOpen ? "Portal Active" : isPortalClosed ? "Window Ended" : "Until Opening"}
            </div>
          </div>
        </div>

        {/* Rules Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <RuleCard 
            icon={Info}
            title="Grad Transfers"
            description="Student-athletes who have completed their degree retain the right to enter the portal at any time."
            status="Always Open"
            color="text-blue-500"
          />
          <RuleCard 
            icon={AlertTriangle}
            title="Coaching Changes"
            description="30-day window opens specifically for players on a roster where the head coach has left."
            status="Conditional"
            color="text-amber-500"
          />
          <RuleCard 
            icon={CheckCircle2}
            title="Post-Season Exception"
            description="Players on CFP National Championship teams get an additional 5-day window."
            status="Jan 17-21"
            color="text-emerald-500"
          />
        </div>

        {/* Active Coaching Changes */}
        <div className="space-y-4">
          <h2 className="text-2xl font-heading font-bold">Active Roster Events</h2>
          <div className="bg-card rounded-xl border border-border overflow-hidden shadow-luxury">
            <div className="grid grid-cols-4 bg-secondary/30 p-4 text-sm font-medium text-muted-foreground border-b border-border">
              <div>School</div>
              <div>Event Date</div>
              <div>Status</div>
              <div>Window Expires</div>
            </div>
            {MOCK_CHANGES.map((change, i) => (
              <div key={i} className="grid grid-cols-4 p-4 items-center border-b border-border last:border-0 hover:bg-secondary/10 transition-colors">
                <div className="font-bold text-foreground">{change.school}</div>
                <div className="text-sm">{change.date}</div>
                <div><Badge variant="outline" className={change.status.includes("Open") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-secondary"}>{change.status}</Badge></div>
                <div className="text-sm text-muted-foreground flex items-center gap-1">
                  Dec 28, 2025 <ArrowRight className="h-3 w-3" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Portal News Section */}
        <section className="mt-12">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center animate-pulse">
                <span className="text-white text-xl">🔴</span>
              </div>
              <div>
                <h2 className="text-3xl font-heading font-bold text-foreground">
                  LIVE PORTAL NEWS
                </h2>
                <p className="text-sm text-muted-foreground">
                  Real-time updates across FBS, FCS, D2 & D3
                  {newsData?.totalFound ? ` • ${newsData.totalFound} articles` : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground hidden sm:block">
                {dataUpdatedAt ? `Updated ${formatDistanceToNow(new Date(dataUpdatedAt), { addSuffix: true })}` : ""}
              </span>
              <button 
                onClick={() => refetchNews()}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 flex items-center gap-2 font-medium transition-colors"
                data-testid="button-refresh-news"
              >
                <RefreshCw className={`h-4 w-4 ${newsLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {/* Division Filter Tabs */}
          <div className="flex gap-2 mb-6 flex-wrap">
            <button 
              onClick={() => setActiveDivision('all')}
              className={`px-4 py-2 rounded-full font-medium transition-colors ${
                activeDivision === 'all' 
                  ? 'bg-gray-900 text-white' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
              data-testid="tab-all"
            >
              📰 All News
            </button>
            <button 
              onClick={() => setActiveDivision('fbs')}
              className={`px-4 py-2 rounded-full font-medium transition-colors ${
                activeDivision === 'fbs' 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
              }`}
              data-testid="tab-fbs"
            >
              🏈 FBS
            </button>
            <button 
              onClick={() => setActiveDivision('fcs')}
              className={`px-4 py-2 rounded-full font-medium transition-colors ${
                activeDivision === 'fcs' 
                  ? 'bg-green-600 text-white' 
                  : 'bg-green-50 text-green-700 hover:bg-green-100'
              }`}
              data-testid="tab-fcs"
            >
              🦸 FCS
            </button>
            <button 
              onClick={() => setActiveDivision('d2')}
              className={`px-4 py-2 rounded-full font-medium transition-colors ${
                activeDivision === 'd2' 
                  ? 'bg-purple-600 text-white' 
                  : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
              }`}
              data-testid="tab-d2"
            >
              🏆 Division II
            </button>
            <button 
              onClick={() => setActiveDivision('d3')}
              className={`px-4 py-2 rounded-full font-medium transition-colors ${
                activeDivision === 'd3' 
                  ? 'bg-orange-600 text-white' 
                  : 'bg-orange-50 text-orange-700 hover:bg-orange-100'
              }`}
              data-testid="tab-d3"
            >
              🎓 Division III
            </button>
          </div>

          {/* Two-Column Layout: News + Twitter */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            
            {/* LEFT COLUMN: RSS News Feed (3/5 width) */}
            <div className="lg:col-span-3 space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-gradient-to-r from-gray-800 to-gray-900 px-4 py-3">
                  <h3 className="font-semibold text-white flex items-center gap-2">
                    📰 Latest Headlines
                    <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full animate-pulse">
                      LIVE
                    </span>
                  </h3>
                </div>
                {newsLoading ? (
                  <div className="p-8 text-center">
                    <RefreshCw className="h-8 w-8 animate-spin mx-auto text-primary mb-3" />
                    <p className="text-muted-foreground">Loading transfer portal news...</p>
                  </div>
                ) : articlesToShow.length === 0 ? (
                  <div className="p-8 text-center">
                    <Newspaper className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
                    <p className="text-muted-foreground">No news available</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 max-h-[700px] overflow-y-auto">
                    {articlesToShow.map((article, i) => (
                      <a 
                        key={`${article.source}-${i}`}
                        href={article.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-4 hover:bg-amber-50 transition-colors group"
                        data-testid={`card-news-${i}`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-2xl">{article.logo}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                article.division === 'FBS' ? 'bg-blue-100 text-blue-700' :
                                article.division === 'FCS' ? 'bg-green-100 text-green-700' :
                                article.division === 'D2' ? 'bg-purple-100 text-purple-700' :
                                'bg-orange-100 text-orange-700'
                              }`}>
                                {article.division}
                              </span>
                              <span className="text-xs text-gray-500">{article.source}</span>
                              <span className="text-xs text-gray-400">•</span>
                              <span className="text-xs text-gray-500">
                                {article.pubDate ? formatDistanceToNow(new Date(article.pubDate), { addSuffix: true }) : "Recent"}
                              </span>
                            </div>
                            <p className="font-medium text-gray-900 line-clamp-2 group-hover:text-amber-600" data-testid={`text-headline-${i}`}>
                              {article.title}
                            </p>
                            {article.snippet && (
                              <p className="text-sm text-gray-500 line-clamp-1 mt-1">
                                {article.snippet}
                              </p>
                            )}
                          </div>
                          <span className="text-gray-400 group-hover:text-amber-500 transition-colors">→</span>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Twitter Feeds (2/5 width) */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* FBS Transfer Portal Twitter */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-blue-600 px-4 py-3">
                  <h3 className="font-semibold text-white flex items-center gap-2">
                    🏈 FBS Portal Updates
                  </h3>
                </div>
                <div className="p-2 max-h-[350px] overflow-y-auto bg-gray-50">
                  <a 
                    className="twitter-timeline" 
                    data-height="320"
                    data-theme="light"
                    data-chrome="noheader nofooter noborders transparent"
                    href="https://twitter.com/On3Transfers"
                  >
                    <div className="p-4 text-center text-sm text-gray-500">
                      <div className="animate-pulse">Loading @On3Transfers...</div>
                    </div>
                  </a>
                </div>
              </div>

              {/* FCS Transfer Portal Twitter */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-green-600 px-4 py-3">
                  <h3 className="font-semibold text-white flex items-center gap-2">
                    🦸 FCS Portal Updates
                  </h3>
                </div>
                <div className="p-2 max-h-[350px] overflow-y-auto bg-gray-50">
                  <a 
                    className="twitter-timeline" 
                    data-height="320"
                    data-theme="light"
                    data-chrome="noheader nofooter noborders transparent"
                    href="https://twitter.com/FCS_Transfer"
                  >
                    <div className="p-4 text-center text-sm text-gray-500">
                      <div className="animate-pulse">Loading FCS Portal...</div>
                    </div>
                  </a>
                </div>
              </div>

              {/* D2/D3 Updates */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-purple-600 px-4 py-3">
                  <h3 className="font-semibold text-white flex items-center gap-2">
                    🏆 D2/D3 Updates
                  </h3>
                </div>
                <div className="p-2 max-h-[350px] overflow-y-auto bg-gray-50">
                  <a 
                    className="twitter-timeline" 
                    data-height="320"
                    data-theme="light"
                    data-chrome="noheader nofooter noborders transparent"
                    href="https://twitter.com/NCAA_DII"
                  >
                    <div className="p-4 text-center text-sm text-gray-500">
                      <div className="animate-pulse">Loading D2/D3 updates...</div>
                    </div>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

      </div>
      <ChatWidget />
    </Layout>
  );
}

function RuleCard({ icon: Icon, title, description, status, color }: any) {
  return (
    <Card className="shadow-sm border-border hover:border-primary/30 transition-all">
      <CardHeader className="pb-3">
        <div className={`h-10 w-10 rounded-lg bg-secondary/50 flex items-center justify-center mb-2 ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
          {description}
        </p>
        <Badge variant="secondary" className="font-medium">{status}</Badge>
      </CardContent>
    </Card>
  )
}
