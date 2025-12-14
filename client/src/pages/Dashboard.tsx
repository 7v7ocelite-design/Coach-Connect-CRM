
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Users, 
  Star, 
  Mail, 
  Phone, 
  ArrowUpRight, 
  Timer,
  TrendingUp,
  AlertCircle
} from "lucide-react";
import { motion } from "framer-motion";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { useQuery } from "@tanstack/react-query";
import { type CoachingChange } from "@shared/schema";
import ChatWidget from "@/components/ChatWidget";
import Paywall from "@/components/Paywall";

export default function Dashboard() {
  const { data: stats } = useQuery({
    queryKey: ['/api/stats'],
    queryFn: async () => {
      const res = await fetch('/api/stats');
      if (!res.ok) throw new Error('Failed to fetch stats');
      return res.json();
    },
  });

  const { data: coachingChanges = [] } = useQuery<CoachingChange[]>({
    queryKey: ['/api/coaching-changes'],
    queryFn: async () => {
      const res = await fetch('/api/coaching-changes');
      if (!res.ok) throw new Error('Failed to fetch coaching changes');
      return res.json();
    },
  });
  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const item = {
    hidden: { y: 20, opacity: 0 },
    show: { y: 0, opacity: 1 }
  };

  const pieData = [
    { name: 'FBS', value: 133, color: 'hsl(46, 66%, 52%)' }, // Gold
    { name: 'FCS', value: 128, color: 'hsl(222, 47%, 11%)' }, // Navy
  ];

  const barData = [
    { name: 'SEC', value: 245 },
    { name: 'Big 10', value: 210 },
    { name: 'ACC', value: 180 },
    { name: 'Big 12', value: 195 },
  ];

  return (
    <Layout>
      <Paywall>
      <motion.div 
        variants={container}
        initial="hidden"
        animate="show"
        className="space-y-8"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-heading font-bold text-foreground">Executive Summary</h1>
            <p className="text-muted-foreground mt-1">Real-time intelligence for the 2025-2026 Cycle</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="border-gold-hover">Export Report</Button>
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
              <TrendingUp className="mr-2 h-4 w-4" /> Market Analysis
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard 
            title="Total Coaches" 
            value={stats?.totalCoaches || 0} 
            icon={Users} 
            trend="+12 this week" 
            delay={0}
          />
          <StatsCard 
            title="High Priority" 
            value={stats?.highPriority || 0} 
            icon={Star} 
            trend="Active Hiring" 
            delay={0.1}
          />
          <StatsCard 
            title="Direct Emails" 
            value={stats?.withEmail || 0} 
            icon={Mail} 
            trend={`${Math.round(((stats?.withEmail || 0) / (stats?.totalCoaches || 1)) * 100)}% Coverage`}
            delay={0.2}
          />
          <StatsCard 
            title="Premium Contacts" 
            value={stats?.withPhone || 0} 
            icon={Phone} 
            trend="Mobile Available" 
            delay={0.3}
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Transfer Window Widget */}
          <motion.div variants={item} className="lg:col-span-1">
            <Card className="h-full shadow-luxury border-border hover:border-primary/30 transition-colors">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Transfer Window</span>
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">OPEN</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center py-6">
                <div className="relative h-48 w-48 flex items-center justify-center">
                  {/* Circular Progress Mockup */}
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="45" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
                    <circle 
                      cx="50" cy="50" r="45" 
                      fill="none" 
                      stroke="hsl(var(--primary))" 
                      strokeWidth="8" 
                      strokeDasharray="283"
                      strokeDashoffset="70"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-3xl font-heading font-bold text-foreground">11</span>
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">Days Left</span>
                  </div>
                </div>
                <div className="mt-6 text-center space-y-1">
                  <p className="font-medium text-foreground">Winter Window</p>
                  <p className="text-sm text-muted-foreground">Jan 2 - Jan 16, 2026</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Division Breakdown */}
          <motion.div variants={item} className="lg:col-span-2">
            <Card className="h-full shadow-luxury border-border">
              <CardHeader>
                <CardTitle>Market Composition</CardTitle>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} layout="vertical" margin={{ left: 0 }}>
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))' }} width={60} />
                    <Tooltip 
                      cursor={{ fill: 'transparent' }}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={32}>
                      {barData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={index % 2 === 0 ? 'hsl(var(--primary))' : 'hsl(var(--foreground))'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Recent Intel */}
        <motion.div variants={item}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-heading font-bold">Latest Intel</h2>
            <Button variant="link" className="text-primary hover:text-primary/80">View All Updates <ArrowUpRight className="ml-1 h-4 w-4" /></Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {coachingChanges.slice(0, 3).map((change) => (
              <Card key={change.id} className="shadow-sm border-l-4 border-l-primary hover:shadow-md transition-all">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-lg">{change.school}</h3>
                      <p className="text-sm text-muted-foreground">{change.status}</p>
                    </div>
                    <Badge variant="secondary">{new Date(change.fireDate).toLocaleDateString()}</Badge>
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                    <Timer className="h-4 w-4" />
                    <span>30-Day Window Active</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </motion.div>

      </motion.div>
      </Paywall>
      <ChatWidget />
    </Layout>
  );
}

function StatsCard({ title, value, icon: Icon, trend, delay }: any) {
  return (
    <motion.div
      variants={{
        hidden: { y: 20, opacity: 0 },
        show: { y: 0, opacity: 1 }
      }}
      transition={{ delay }}
    >
      <Card className="shadow-luxury border-border hover:-translate-y-1 transition-transform duration-300">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Icon className="h-5 w-5 text-primary" />
            </div>
          </div>
          <div className="mt-2">
            <h3 className="text-3xl font-heading font-bold text-foreground">{value}</h3>
            <p className="text-xs text-muted-foreground mt-1 font-medium">{trend}</p>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}
