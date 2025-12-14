
import Layout from "@/components/Layout";
import ChatWidget from "@/components/ChatWidget";
import Paywall from "@/components/Paywall";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  CalendarDays, 
  AlertTriangle, 
  CheckCircle2, 
  Info,
  ArrowRight
} from "lucide-react";
import { MOCK_CHANGES } from "@/lib/mockData";

export default function Intel() {
  return (
    <Layout>
      <Paywall>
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
            <div className="text-3xl font-heading font-bold text-primary">15 DAYS</div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">Duration</div>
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

      </div>
      </Paywall>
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
