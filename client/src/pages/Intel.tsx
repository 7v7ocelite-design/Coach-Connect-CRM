import { useState, useEffect } from "react";
import Layout from "@/components/Layout";
import ChatWidget from "@/components/ChatWidget";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { DivisionTabs, type DivisionFilter } from "@/components/ui/DivisionTabs";
import { NewsCard } from "@/components/ui/NewsCard";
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
  const [activeDivision, setActiveDivision] = useState<DivisionFilter>("all");
  const portalOpenDate = new Date("2026-01-02");
  const portalCloseDate = new Date("2026-01-15");
  const today = new Date();
  const daysUntilOpen = differenceInDays(portalOpenDate, today);
  const isPortalOpen = today >= portalOpenDate && today <= portalCloseDate;
  const isPortalClosed = today > portalCloseDate;

  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://platform.twitter.com/widgets.js';
    script.async = true;
    document.body.appendChild(script);
    
    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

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

  const RefreshButton = (
    <button
      onClick={() => refetchNews()}
      className="px-3 py-1.5 bg-primary/20 hover:bg-primary/30 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
      data-testid="button-refresh-news"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${newsLoading ? 'animate-spin' : ''}`} />
      Refresh
    </button>
  );

  return (
    <Layout>
      <div className="space-y-8 max-w-6xl mx-auto">
        {/* Page Header */}
        <div className="text-center space-y-4 mb-8">
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 px-4 py-1">
            2025-2026 Cycle
          </Badge>
          <h1 className="text-5xl font-heading font-bold">Transfer Portal Intel</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Transfer Portal, Coaching Changes, NIL & Recruiting news across ALL divisions
          </p>
        </div>

        {/* Division Filter Tabs - Pinned under title */}
        <div className="sticky top-16 z-30 bg-background/95 backdrop-blur-sm py-4 -mx-6 px-6 border-b border-border">
          <DivisionTabs
            activeTab={activeDivision}
            onTabChange={setActiveDivision}
          />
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
          <div className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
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
                <div>
                  <Badge variant="outline" className={change.status.includes("Open") ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-secondary"}>
                    {change.status}
                  </Badge>
                </div>
                <div className="text-sm text-muted-foreground flex items-center gap-1">
                  Dec 28, 2025 <ArrowRight className="h-3 w-3" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Portal News Section */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center animate-pulse">
                <span className="text-white text-lg">🔴</span>
              </div>
              <div>
                <h2 className="text-2xl font-heading font-bold text-foreground">
                  LIVE PORTAL NEWS
                </h2>
                <p className="text-sm text-muted-foreground">
                  {newsData?.totalFound ? `${newsData.totalFound} articles` : "Loading..."} • 
                  {dataUpdatedAt ? ` Updated ${formatDistanceToNow(new Date(dataUpdatedAt), { addSuffix: true })}` : ""}
                </p>
              </div>
            </div>
          </div>

          {/* Two-Column Layout: News + Social Feeds */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            
            {/* LEFT COLUMN: Collapsible News Feed (3/5 width) */}
            <div className="lg:col-span-3">
              <CollapsibleSection
                title="📰 Latest Headlines"
                subtitle={articlesToShow.length > 0 ? `${articlesToShow.length} articles` : undefined}
                badge={
                  <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full animate-pulse ml-2">
                    LIVE
                  </span>
                }
                headerAction={RefreshButton}
                defaultOpen={true}
                maxHeight="600px"
              >
                {newsLoading ? (
                  <div className="p-8 text-center">
                    <RefreshCw className="h-8 w-8 animate-spin mx-auto text-primary mb-3" />
                    <p className="text-muted-foreground">Loading transfer portal news...</p>
                  </div>
                ) : articlesToShow.length === 0 ? (
                  <div className="p-8 text-center">
                    <Newspaper className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
                    <p className="text-muted-foreground">No news available for this division</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {articlesToShow.map((article, i) => (
                      <NewsCard
                        key={`${article.source}-${i}`}
                        title={article.title}
                        link={article.link}
                        pubDate={article.pubDate}
                        source={article.source}
                        logo={article.logo}
                        division={article.division}
                        snippet={article.snippet}
                        data-testid={`card-news-${i}`}
                      />
                    ))}
                  </div>
                )}
              </CollapsibleSection>
            </div>

            {/* RIGHT COLUMN: Division-specific feeds (2/5 width) */}
            <div className="lg:col-span-2 space-y-4">
              
              {/* FBS Portal Updates */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-blue-600 px-4 py-3 flex items-center gap-2">
                  <span className="text-xl">🏈</span>
                  <h3 className="font-semibold text-white">FBS Portal Updates</h3>
                </div>
                <div className="p-3 bg-gray-50 max-h-[300px] overflow-y-auto">
                  <a 
                    className="twitter-timeline" 
                    data-height="280"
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

              {/* FCS Portal Updates */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-green-600 px-4 py-3 flex items-center gap-2">
                  <img 
                    src="/attached_assets/ChatGPT_Image_Dec_19,_2025,_09_04_33_PM_1766244440010.png" 
                    alt="FCS Logo" 
                    className="h-6 w-6 object-contain rounded"
                  />
                  <h3 className="font-semibold text-white">FCS Portal Updates</h3>
                </div>
                <div className="p-3 bg-gray-50 max-h-[300px] overflow-y-auto">
                  <a 
                    className="twitter-timeline" 
                    data-height="280"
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
                <div className="bg-purple-600 px-4 py-3 flex items-center gap-3">
                  <img 
                    src="/attached_assets/ChatGPT_Image_Dec_19,_2025,_09_04_37_PM_1766244440011.png" 
                    alt="D2 Logo" 
                    className="h-6 w-6 object-contain rounded"
                  />
                  <img 
                    src="/attached_assets/ChatGPT_Image_Dec_19,_2025,_09_04_29_PM_1766244440008.png" 
                    alt="D3 Logo" 
                    className="h-6 w-6 object-contain rounded"
                  />
                  <h3 className="font-semibold text-white">D2/D3 Updates</h3>
                </div>
                <div className="p-3 bg-gray-50 max-h-[300px] overflow-y-auto">
                  <a 
                    className="twitter-timeline" 
                    data-height="280"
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

        {/* COACHING CAROUSEL SECTION */}
        <section className="mt-10">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-3 font-heading">
                🎠 COACHING CAROUSEL
                <span className="text-xs bg-white text-amber-600 px-2 py-1 rounded-full font-medium">
                  BREAKING NEWS
                </span>
              </h3>
              <p className="text-amber-100 text-sm">
                Live coaching hires, fires, and staff changes across all divisions
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4">
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="bg-gray-100 px-3 py-2 text-sm font-medium text-gray-700">
                  @Brett_McMurphy • FBS Insider
                </div>
                <a 
                  className="twitter-timeline" 
                  data-height="350"
                  data-theme="light"
                  data-chrome="noheader nofooter noborders"
                  href="https://twitter.com/Brett_McMurphy"
                >
                  <div className="p-4 text-center text-sm text-gray-500 animate-pulse">Loading...</div>
                </a>
              </div>
              
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="bg-gray-100 px-3 py-2 text-sm font-medium text-gray-700">
                  @PeteThamel • ESPN
                </div>
                <a 
                  className="twitter-timeline" 
                  data-height="350"
                  data-theme="light"
                  data-chrome="noheader nofooter noborders"
                  href="https://twitter.com/PeteThamel"
                >
                  <div className="p-4 text-center text-sm text-gray-500 animate-pulse">Loading...</div>
                </a>
              </div>

              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="bg-green-100 px-3 py-2 text-sm font-medium text-green-700">
                  @HeroSportsFCS • FCS Coverage
                </div>
                <a 
                  className="twitter-timeline" 
                  data-height="350"
                  data-theme="light"
                  data-chrome="noheader nofooter noborders"
                  href="https://twitter.com/HeroSportsCFB"
                >
                  <div className="p-4 text-center text-sm text-gray-500 animate-pulse">Loading...</div>
                </a>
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
