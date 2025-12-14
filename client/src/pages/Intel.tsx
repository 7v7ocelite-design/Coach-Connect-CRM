
import Layout from "@/components/Layout";
import ChatWidget from "@/components/ChatWidget";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { format, differenceInDays } from "date-fns";

interface NewsArticle {
  Title: string;
  Updated: string;
  Source: string;
  Content: string;
  Url?: string;
  OriginalSource?: string;
}

export default function Intel() {
  const portalOpenDate = new Date("2026-01-02");
  const portalCloseDate = new Date("2026-01-15");
  const today = new Date();
  const daysUntilOpen = differenceInDays(portalOpenDate, today);
  const isPortalOpen = today >= portalOpenDate && today <= portalCloseDate;
  const isPortalClosed = today > portalCloseDate;

  const { data: newsData, isLoading: newsLoading, refetch: refetchNews, dataUpdatedAt } = useQuery<NewsArticle[] | { news: NewsArticle[], message?: string }>({
    queryKey: ["portal-news"],
    queryFn: async () => {
      const res = await fetch("/api/portal-news");
      return res.json();
    },
    refetchInterval: 1000 * 60 * 60, // Refresh every hour
    staleTime: 1000 * 60 * 30, // Consider stale after 30 minutes
  });

  const newsArticles = Array.isArray(newsData) ? newsData : (newsData?.news || []);

  const getSummary = (content: string): string => {
    if (!content) return "";
    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 10);
    return sentences.slice(0, 2).join(". ").trim() + (sentences.length > 0 ? "." : "");
  };

  return (
    <Layout>
      <div className="space-y-8 max-w-5xl mx-auto">
        <div className="text-center space-y-4 mb-12">
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 px-4 py-1">2025-2026 Cycle</Badge>
          <h1 className="text-5xl font-heading font-bold">Transfer Portal Intel</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Strategic analysis of the NCAA Transfer Portal, Roster Cap Management, and Talent Acquisition.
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

        {/* Live Transfer Portal News Feed */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <Newspaper className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-2xl font-heading font-bold">Live Portal News</h2>
                <p className="text-sm text-muted-foreground">
                  {dataUpdatedAt ? `Last updated: ${format(new Date(dataUpdatedAt), "MMM d, h:mm a")}` : "Auto-updates every hour"}
                </p>
              </div>
            </div>
            <button 
              onClick={() => refetchNews()}
              className="flex items-center gap-2 px-4 py-2 bg-secondary hover:bg-secondary/80 rounded-lg text-sm font-medium transition-colors"
              data-testid="button-refresh-news"
            >
              <RefreshCw className={`h-4 w-4 ${newsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {newsLoading ? (
            <div className="bg-card rounded-xl border border-border p-8 text-center">
              <RefreshCw className="h-8 w-8 animate-spin mx-auto text-primary mb-3" />
              <p className="text-muted-foreground">Loading transfer portal news...</p>
            </div>
          ) : newsArticles.length === 0 ? (
            <div className="bg-card rounded-xl border border-border p-8 text-center">
              <Newspaper className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No transfer portal news available at this time.</p>
              <p className="text-xs text-muted-foreground mt-2">News feed updates automatically every hour</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {newsArticles.slice(0, 10).map((article, i) => (
                <Card key={i} className="shadow-sm border-border hover:border-primary/30 transition-all" data-testid={`card-news-${i}`}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-xs">
                            {article.Source || article.OriginalSource || "CFB News"}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {article.Updated ? format(new Date(article.Updated), "MMM d, yyyy • h:mm a") : "Recent"}
                          </span>
                        </div>
                        <h3 className="font-bold text-foreground leading-tight" data-testid={`text-headline-${i}`}>
                          {article.Title}
                        </h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {getSummary(article.Content)}
                        </p>
                      </div>
                      {article.Url && (
                        <a 
                          href={article.Url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="shrink-0 p-2 hover:bg-secondary rounded-lg transition-colors"
                          data-testid={`link-article-${i}`}
                        >
                          <ExternalLink className="h-4 w-4 text-muted-foreground" />
                        </a>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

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
