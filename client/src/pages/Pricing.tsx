import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Check, 
  Star, 
  Zap, 
  Shield, 
  Users, 
  Database, 
  TrendingUp, 
  MessageCircle,
  FileText,
  Clock,
  Mail
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ChatWidget from "@/components/ChatWidget";

interface PlanFeature {
  text: string;
  included: boolean;
}

interface PricingPlan {
  id: string;
  name: string;
  tagline: string;
  price: string;
  period: string;
  priceId?: string;
  popular?: boolean;
  features: PlanFeature[];
  buttonText: string;
  buttonVariant: "default" | "outline" | "secondary";
}

interface StripeConfig {
  publishableKey: string;
  prices: {
    plus: string | null;
    pro: string | null;
  };
}

export default function Pricing() {
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: stripeConfig } = useQuery<StripeConfig>({
    queryKey: ["/api/stripe/config"],
    queryFn: async () => {
      const res = await fetch("/api/stripe/config", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch Stripe config");
      return res.json();
    },
    staleTime: 1000 * 60 * 60,
  });

  const plans: PricingPlan[] = useMemo(() => [
    {
      id: "free",
      name: "Free",
      tagline: "Get Started",
      price: "$0",
      period: "",
      features: [
        { text: "Limited coach database access (no contact info)", included: true },
        { text: "See total coaches by division (FBS, FCS, etc.)", included: true },
        { text: "3 free AI Portal Advisor questions", included: true },
        { text: "Full coach contacts", included: false },
        { text: "Match results", included: false },
        { text: "Unlimited AI Assistant", included: false },
      ],
      buttonText: "Sign up free",
      buttonVariant: "outline",
    },
    {
      id: "weekly",
      name: "Weekly Pass",
      tagline: "Try It Out",
      price: "$8.99",
      period: "/week",
      priceId: stripeConfig?.prices?.plus || undefined,
      features: [
        { text: "Full coach contact info (emails & phones)", included: true },
        { text: "Transfer Portal Intel", included: true },
        { text: "View all match results", included: true },
        { text: "AI Portal Advisor (unlimited)", included: true },
        { text: "Email support", included: true },
        { text: "Cancel anytime", included: true },
      ],
      buttonText: "Start Weekly – $8.99",
      buttonVariant: "default",
    },
    {
      id: "monthly",
      name: "Monthly",
      tagline: "Best Value",
      price: "$29.99",
      period: "/month",
      priceId: stripeConfig?.prices?.pro || undefined,
      popular: true,
      features: [
        { text: "Everything in Weekly, plus:", included: true },
        { text: "Save 17% vs weekly", included: true },
        { text: "Priority match notifications", included: true },
        { text: "Advanced school fit analysis", included: true },
        { text: "Priority support", included: true },
        { text: "Full portal window coverage", included: true },
      ],
      buttonText: "Start Monthly – $29.99",
      buttonVariant: "default",
    },
    {
      id: "portal",
      name: "Portal Pass",
      tagline: "Full Window Access",
      price: "$49.99",
      period: "one-time",
      features: [
        { text: "Everything in Monthly", included: true },
        { text: "Access through entire Jan 2-16 window", included: true },
        { text: "Unlimited coach contacts", included: true },
        { text: "Unlimited AI assistance", included: true },
        { text: "One-on-one strategy session", included: true },
        { text: "No recurring charges", included: true },
      ],
      buttonText: "Get Portal Pass – $49.99",
      buttonVariant: "secondary",
    },
  ], [stripeConfig]);

  const handlePlanSelect = async (plan: PricingPlan) => {
    if (plan.id === "free") {
      const meRes = await fetch("/api/me", { credentials: "include" });
      const meData = await meRes.json();
      if (!meData.user) {
        setLocation("/register");
      } else {
        setLocation("/dashboard");
      }
      return;
    }

    if (!plan.priceId) {
      toast({
        title: "Coming Soon",
        description: "This plan is launching soon! Contact us for early access.",
      });
      return;
    }

    setIsLoading(plan.id);
    try {
      const meRes = await fetch("/api/me", { credentials: "include" });
      const meData = await meRes.json();
      
      if (!meData.user) {
        setLocation("/login?redirect=/pricing");
        return;
      }

      const response = await fetch("/api/stripe/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ 
          priceId: plan.priceId 
        }),
      });

      const data = await response.json();
      
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || "Failed to create checkout session");
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(null);
    }
  };

  return (
    <Layout>
      <div className="max-w-6xl mx-auto py-12 px-4">
        <div className="text-center mb-12">
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 px-4 py-1 mb-4">
            Choose Your Plan
          </Badge>
          <h1 className="text-5xl font-heading font-bold mb-4">
            Get Your <span className="text-primary">Roster Spot</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Join thousands of athletes using CFB Pipeline to connect with coaches and find their perfect program.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {plans.map((plan) => (
            <Card 
              key={plan.id}
              className={`relative overflow-hidden transition-all duration-300 hover:shadow-xl ${
                plan.popular 
                  ? "border-2 border-primary shadow-luxury scale-[1.02] md:scale-105" 
                  : "border hover:border-primary/50"
              }`}
              data-testid={`card-plan-${plan.id}`}
            >
              {plan.popular && (
                <div className="absolute top-0 left-0 right-0 bg-primary text-white text-center py-2 text-sm font-bold uppercase tracking-wider">
                  Most Popular
                </div>
              )}
              <CardHeader className={`pb-4 ${plan.popular ? "pt-12" : ""}`}>
                <CardDescription className="text-primary font-medium uppercase tracking-wider text-xs">
                  {plan.tagline}
                </CardDescription>
                <CardTitle className="text-2xl font-heading">{plan.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-baseline gap-1">
                  <span className="text-5xl font-bold font-heading">{plan.price}</span>
                  <span className="text-muted-foreground">{plan.period}</span>
                </div>
                
                <div className="space-y-3 min-h-[280px]">
                  {plan.features.map((feature, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <div className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        feature.included 
                          ? "bg-primary/10 text-primary" 
                          : "bg-muted text-muted-foreground"
                      }`}>
                        <Check className="h-3 w-3" />
                      </div>
                      <p className={`text-sm ${feature.included ? "" : "text-muted-foreground line-through"}`}>
                        {feature.text}
                      </p>
                    </div>
                  ))}
                </div>

                <Button 
                  className={`w-full h-12 text-base font-bold ${
                    plan.popular ? "bg-primary hover:bg-primary/90" : ""
                  }`}
                  variant={plan.buttonVariant}
                  onClick={() => handlePlanSelect(plan)}
                  disabled={isLoading === plan.id}
                  data-testid={`button-select-${plan.id}`}
                >
                  {isLoading === plan.id ? "Processing..." : plan.buttonText}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <Card className="bg-secondary/30">
            <CardContent className="pt-6">
              <h3 className="font-heading text-xl font-bold mb-4 flex items-center gap-2">
                <Star className="h-5 w-5 text-primary fill-primary" />
                Why Athletes Choose Us
              </h3>
              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Star className="h-5 w-5 text-primary fill-primary" />
                  </div>
                  <div>
                    <p className="font-medium">"Found my dream school in 2 weeks"</p>
                    <p className="text-sm text-muted-foreground">- D2 Transfer, 2024</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Star className="h-5 w-5 text-primary fill-primary" />
                  </div>
                  <div>
                    <p className="font-medium">"The coach database is a game-changer"</p>
                    <p className="text-sm text-muted-foreground">- JUCO Recruit, 2024</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Star className="h-5 w-5 text-primary fill-primary" />
                  </div>
                  <div>
                    <p className="font-medium">"Got 5 offers after using the portal intel"</p>
                    <p className="text-sm text-muted-foreground">- FCS Athlete, 2024</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <h3 className="font-heading text-xl font-bold mb-4">What's Included Across Plans</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2 text-sm">
                  <Database className="h-4 w-4 text-primary" />
                  Coach Database
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  Portal Intel
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Users className="h-4 w-4 text-primary" />
                  Roster Tracking
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Zap className="h-4 w-4 text-primary" />
                  AI Assistant
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <MessageCircle className="h-4 w-4 text-primary" />
                  Live Support
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <FileText className="h-4 w-4 text-primary" />
                  Custom Reports
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-primary" />
                  Fast Response
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="h-4 w-4 text-primary" />
                  Weekly Updates
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-4">
                Feature availability varies by plan. See individual plans for details.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="text-center mt-8">
          <p className="text-sm text-muted-foreground mb-4">
            Cancel anytime. Secure payment via Stripe. Questions? Contact us at support@cfbpipeline.com
          </p>
          <Button 
            variant="ghost" 
            onClick={() => setLocation("/")}
            data-testid="link-back-home"
          >
            Back to Home
          </Button>
        </div>
      </div>
      <ChatWidget />
    </Layout>
  );
}
