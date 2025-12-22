import { useState, useEffect } from "react";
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
  GripVertical,
  Settings2,
  RotateCcw,
  Check,
  Crown,
  User,
  Loader2
} from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { motion } from "framer-motion";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { type CoachingChange } from "@shared/schema";
import ChatWidget from "@/components/ChatWidget";
import CoachingChangesWidget from "@/components/CoachingChangesWidget";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/utils";

const DEFAULT_WIDGET_ORDER = [
  "account",
  "stats",
  "transfer-window",
  "market-composition",
  "coaching-carousel",
  "latest-intel",
];

type WidgetProps = {
  id: string;
  isEditMode: boolean;
  children: React.ReactNode;
  className?: string;
};

function SortableWidget({ id, isEditMode, children, className }: WidgetProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: !isEditMode });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        className,
        isDragging && "opacity-50 z-50",
        isEditMode && "ring-2 ring-dashed ring-primary/30 rounded-lg"
      )}
    >
      {isEditMode && (
        <div
          {...attributes}
          {...listeners}
          className="absolute top-2 right-2 z-10 cursor-grab active:cursor-grabbing bg-white/90 rounded p-1.5 shadow-sm border"
          data-testid={`drag-handle-${id}`}
        >
          <GripVertical className="h-4 w-4 text-gray-400" />
        </div>
      )}
      {children}
    </div>
  );
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { user, hasActiveSubscription, subscriptionStatus, loading: authLoading } = useAuth();
  const [isEditMode, setIsEditMode] = useState(false);
  const [widgetOrder, setWidgetOrder] = useState<string[]>(DEFAULT_WIDGET_ORDER);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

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

  const { data: savedLayout } = useQuery({
    queryKey: ['/api/dashboard-layout'],
    queryFn: async () => {
      const res = await fetch('/api/dashboard-layout', { credentials: 'include' });
      if (!res.ok) return null;
      return res.json();
    },
  });

  const saveLayoutMutation = useMutation({
    mutationFn: async (order: string[]) => {
      const res = await fetch('/api/dashboard-layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ widgetOrder: order }),
      });
      if (!res.ok) throw new Error('Failed to save layout');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard-layout'] });
    },
  });

  useEffect(() => {
    if (savedLayout?.widgetOrder?.length > 0) {
      setWidgetOrder(savedLayout.widgetOrder);
    }
  }, [savedLayout]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      setWidgetOrder((items) => {
        const oldIndex = items.indexOf(active.id as string);
        const newIndex = items.indexOf(over.id as string);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleSaveLayout = () => {
    saveLayoutMutation.mutate(widgetOrder);
    setIsEditMode(false);
  };

  const handleResetLayout = () => {
    setWidgetOrder(DEFAULT_WIDGET_ORDER);
  };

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

  const barData = [
    { name: 'SEC', value: 245 },
    { name: 'Big 10', value: 210 },
    { name: 'ACC', value: 180 },
    { name: 'Big 12', value: 195 },
  ];

  const handleManageSubscription = async () => {
    try {
      const res = await fetch('/api/customer-portal', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      console.error('Portal error:', error);
    }
  };

  const renderWidget = (widgetId: string) => {
    switch (widgetId) {
      case "account":
        return (
          <SortableWidget key="account" id="account" isEditMode={isEditMode} className="col-span-full relative">
            <motion.div variants={item}>
              <Card className="shadow-luxury border-border hover:border-primary/30 transition-colors bg-gradient-to-r from-white to-primary/5">
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                        {hasActiveSubscription ? (
                          <Crown className="h-7 w-7 text-primary" />
                        ) : (
                          <User className="h-7 w-7 text-gray-400" />
                        )}
                      </div>
                      <div>
                        <h3 className="text-xl font-heading font-bold text-foreground">
                          {authLoading ? 'Loading...' : user ? `Welcome back!` : 'Welcome to CFB Pipeline'}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {user ? user.email : 'Sign in to access premium features'}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      {authLoading ? (
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      ) : user ? (
                        <>
                          <Badge 
                            className={hasActiveSubscription 
                              ? "bg-primary text-white px-3 py-1" 
                              : "bg-gray-100 text-gray-600 px-3 py-1"
                            }
                          >
                            {hasActiveSubscription ? (
                              <>
                                <Crown className="h-3 w-3 mr-1" />
                                Premium
                              </>
                            ) : 'Free Plan'}
                          </Badge>
                          {hasActiveSubscription ? (
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={handleManageSubscription}
                              data-testid="button-manage-subscription"
                            >
                              Manage Subscription
                            </Button>
                          ) : (
                            <Link href="/pricing">
                              <Button 
                                size="sm"
                                className="bg-primary hover:bg-primary/90"
                                data-testid="button-upgrade"
                              >
                                <Crown className="h-3 w-3 mr-1" />
                                Upgrade to Premium
                              </Button>
                            </Link>
                          )}
                        </>
                      ) : (
                        <Link href="/auth">
                          <Button 
                            size="sm"
                            className="bg-primary hover:bg-primary/90"
                            data-testid="button-signin-dashboard"
                          >
                            Sign In
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </SortableWidget>
        );

      case "stats":
        return (
          <SortableWidget key="stats" id="stats" isEditMode={isEditMode} className="col-span-full relative">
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
          </SortableWidget>
        );

      case "transfer-window":
        return (
          <SortableWidget key="transfer-window" id="transfer-window" isEditMode={isEditMode} className="relative">
            <motion.div variants={item}>
              <Card className="h-full shadow-luxury border-border hover:border-primary/30 transition-colors">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Transfer Window</span>
                    <span className="text-sm text-muted-foreground">Portal opens January 2nd 2026</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col items-center justify-center py-6">
                  <div className="relative h-48 w-48 flex items-center justify-center">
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
          </SortableWidget>
        );

      case "market-composition":
        return (
          <SortableWidget key="market-composition" id="market-composition" isEditMode={isEditMode} className="lg:col-span-2 relative">
            <motion.div variants={item}>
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
          </SortableWidget>
        );

      case "coaching-carousel":
        return (
          <SortableWidget key="coaching-carousel" id="coaching-carousel" isEditMode={isEditMode} className="lg:col-span-1 relative">
            <motion.div variants={item}>
              <CoachingChangesWidget />
            </motion.div>
          </SortableWidget>
        );

      case "latest-intel":
        return (
          <SortableWidget key="latest-intel" id="latest-intel" isEditMode={isEditMode} className="col-span-full relative">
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
          </SortableWidget>
        );

      default:
        return null;
    }
  };

  return (
    <Layout>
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
            {isEditMode ? (
              <>
                <Button variant="outline" onClick={handleResetLayout} data-testid="button-reset-layout">
                  <RotateCcw className="mr-2 h-4 w-4" /> Reset
                </Button>
                <Button 
                  className="bg-primary text-primary-foreground hover:bg-primary/90" 
                  onClick={handleSaveLayout}
                  disabled={saveLayoutMutation.isPending}
                  data-testid="button-save-layout"
                >
                  <Check className="mr-2 h-4 w-4" /> Save Layout
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" className="border-gold-hover" onClick={() => setIsEditMode(true)} data-testid="button-edit-layout">
                  <Settings2 className="mr-2 h-4 w-4" /> Customize
                </Button>
                <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
                  <TrendingUp className="mr-2 h-4 w-4" /> Market Analysis
                </Button>
              </>
            )}
          </div>
        </div>

        {isEditMode && (
          <div className="bg-primary/10 border border-primary/20 rounded-lg p-3 text-sm text-primary">
            Drag widgets to rearrange your dashboard. Click "Save Layout" when done.
          </div>
        )}

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={widgetOrder} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {widgetOrder.map((widgetId) => renderWidget(widgetId))}
            </div>
          </SortableContext>
        </DndContext>

      </motion.div>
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
