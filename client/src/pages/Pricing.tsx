import { useState } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Check, Star, Zap, Shield, Users, Database, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ChatWidget from "@/components/ChatWidget";

const WEEKLY_PRICE_ID = "price_1Se59lIYPjVdWRWCgmdLZyhk";

export default function Pricing() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const handleSubscribe = async () => {
    if (!email) {
      toast({
        title: "Email Required",
        description: "Please enter your email to continue.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email, 
          priceId: WEEKLY_PRICE_ID 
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
      setIsLoading(false);
    }
  };

  const features = [
    { icon: Database, text: "Full Coach Database Access", description: "1,600+ verified coach contacts" },
    { icon: TrendingUp, text: "Transfer Portal Intel", description: "Real-time portal updates and analysis" },
    { icon: Users, text: "Roster Opportunity Tracking", description: "Know which teams need your position" },
    { icon: Zap, text: "AI Recruiting Assistant", description: "Get instant answers to recruiting questions" },
    { icon: Shield, text: "Priority Support", description: "Direct help when you need it" },
    { icon: Star, text: "Weekly Updates", description: "Fresh intel delivered every week" },
  ];

  return (
    <Layout>
      <div className="max-w-4xl mx-auto py-12 px-4">
        <div className="text-center mb-12">
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 px-4 py-1 mb-4">
            Limited Time Offer
          </Badge>
          <h1 className="text-5xl font-heading font-bold mb-4">
            Get Your <span className="text-primary">Roster Spot</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Join thousands of athletes using CFB Pipeline to connect with coaches and find their perfect program.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 items-start">
          <Card className="border-2 border-primary shadow-luxury relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-primary text-white px-4 py-1 text-sm font-bold">
              MOST POPULAR
            </div>
            <CardHeader className="pb-4">
              <CardTitle className="text-2xl font-heading">CFB Pipeline Pro</CardTitle>
              <CardDescription>Everything you need to get recruited</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-bold font-heading">$8.99</span>
                <span className="text-muted-foreground">/week</span>
              </div>
              
              <div className="space-y-3">
                {features.map((feature, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{feature.text}</p>
                      <p className="text-sm text-muted-foreground">{feature.description}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 pt-4 border-t">
                <Input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12"
                  data-testid="input-pricing-email"
                />
                <Button 
                  className="w-full h-12 text-lg font-bold bg-primary hover:bg-primary/90"
                  onClick={handleSubscribe}
                  disabled={isLoading}
                  data-testid="button-subscribe"
                >
                  {isLoading ? "Processing..." : "Start Your Subscription"}
                </Button>
                <p className="text-xs text-center text-muted-foreground">
                  Cancel anytime. Secure payment via Stripe.
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="bg-secondary/30">
              <CardContent className="pt-6">
                <h3 className="font-heading text-xl font-bold mb-3">Why Athletes Choose Us</h3>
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
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <h3 className="font-heading text-xl font-bold mb-3">What's Included</h3>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    Unlimited coach contact searches
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    Real-time transfer portal alerts
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    Position-specific opportunity matching
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    AI-powered recruiting guidance
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    Coaching change notifications
                  </li>
                </ul>
              </CardContent>
            </Card>

            <div className="text-center">
              <Button 
                variant="ghost" 
                onClick={() => setLocation("/")}
                data-testid="link-back-home"
              >
                Back to Home
              </Button>
            </div>
          </div>
        </div>
      </div>
      <ChatWidget />
    </Layout>
  );
}
