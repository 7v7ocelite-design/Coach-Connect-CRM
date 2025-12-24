import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  TrendingUp, 
  TrendingDown, 
  Users, 
  AlertTriangle,
  GraduationCap,
  Target,
  Info
} from "lucide-react";

interface InsightCardProps {
  title: string;
  stat: string;
  description: string;
  trend: "up" | "down" | "neutral";
  icon: React.ReactNode;
}

function InsightCard({ title, stat, description, trend, icon }: InsightCardProps) {
  const trendColor = trend === "up" ? "text-green-500" : trend === "down" ? "text-red-500" : "text-gray-500";
  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Target;
  
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
      <div className="p-2 rounded-lg bg-white shadow-sm">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700">{title}</span>
          <TrendIcon className={`h-3 w-3 ${trendColor}`} />
        </div>
        <p className={`text-lg font-bold ${trendColor}`} data-testid={`stat-${title.toLowerCase().replace(/\s+/g, '-')}`}>
          {stat}
        </p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

export default function ResearchInsightsPanel() {
  const insights = [
    {
      title: "Trench Positions",
      stat: "+20% snap increase",
      description: "OL/DL transfers see significant playing time boost",
      trend: "up" as const,
      icon: <TrendingUp className="h-4 w-4 text-green-600" />,
    },
    {
      title: "QB Transfers",
      stat: "-28.4% pass snap decrease",
      description: "Quarterbacks often face reduced opportunities",
      trend: "down" as const,
      icon: <TrendingDown className="h-4 w-4 text-red-600" />,
    },
    {
      title: "D2 Uncommitted",
      stat: "70% remain uncommitted",
      description: "Most D2 portal entrants don't find new homes",
      trend: "neutral" as const,
      icon: <Users className="h-4 w-4 text-amber-600" />,
    },
    {
      title: "D3 Uncommitted",
      stat: "81% remain uncommitted",
      description: "D3 has lowest portal success rate",
      trend: "neutral" as const,
      icon: <GraduationCap className="h-4 w-4 text-amber-600" />,
    },
  ];

  return (
    <Card className="border shadow-sm" data-testid="research-insights-panel">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Research Insights
          </CardTitle>
          <Badge variant="outline" className="text-xs">
            Portal Data
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {insights.map((insight, index) => (
          <InsightCard key={index} {...insight} />
        ))}
        
        <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-medium text-amber-800">Disclaimer</p>
              <p className="text-xs text-amber-700">
                These are historical statistics based on transfer portal research. 
                Individual results may vary based on position, school fit, and other factors.
              </p>
            </div>
          </div>
        </div>
        
        <div className="pt-2 border-t">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Info className="h-3 w-3" />
            <span>Source: IU Sports Innovation Institute Transfer Portal Study</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
