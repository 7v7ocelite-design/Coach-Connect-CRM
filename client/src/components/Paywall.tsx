import { useState, useEffect, createContext, useContext, ReactNode } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Lock, Crown, ArrowRight } from "lucide-react";

interface SubscriptionContextType {
  email: string | null;
  setEmail: (email: string | null) => void;
  hasActiveSubscription: boolean;
  setHasActiveSubscription: (value: boolean) => void;
  checkSubscription: (email: string) => Promise<boolean>;
  isLoading: boolean;
}

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState<string | null>(() => {
    return localStorage.getItem("cfb_user_email");
  });
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const checkSubscription = async (userEmail: string): Promise<boolean> => {
    try {
      const response = await fetch(`/api/subscription/check/${encodeURIComponent(userEmail)}`);
      const data = await response.json();
      setHasActiveSubscription(data.hasActiveSubscription);
      return data.hasActiveSubscription;
    } catch (error) {
      console.error("Error checking subscription:", error);
      return false;
    }
  };

  useEffect(() => {
    const init = async () => {
      if (email) {
        localStorage.setItem("cfb_user_email", email);
        await checkSubscription(email);
      }
      setIsLoading(false);
    };
    init();
  }, [email]);

  return (
    <SubscriptionContext.Provider value={{ 
      email, 
      setEmail, 
      hasActiveSubscription, 
      setHasActiveSubscription,
      checkSubscription,
      isLoading 
    }}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error("useSubscription must be used within SubscriptionProvider");
  }
  return context;
}

interface PaywallProps {
  children: ReactNode;
}

export default function Paywall({ children }: PaywallProps) {
  const { email, setEmail, hasActiveSubscription, checkSubscription, isLoading } = useSubscription();
  const [inputEmail, setInputEmail] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [, setLocation] = useLocation();

  const handleCheckAccess = async () => {
    if (!inputEmail) return;
    setIsChecking(true);
    const hasAccess = await checkSubscription(inputEmail);
    if (hasAccess) {
      setEmail(inputEmail);
    }
    setIsChecking(false);
  };

  const handleSubscribe = () => {
    if (inputEmail) {
      localStorage.setItem("cfb_user_email", inputEmail);
    }
    setLocation("/pricing");
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (hasActiveSubscription) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <Card className="max-w-lg w-full shadow-luxury border-2 border-primary/20">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Lock className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-heading">Premium Content</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-center text-muted-foreground">
            This content is available exclusively to CFB Pipeline Pro subscribers. 
            Get unlimited access to coach contacts, transfer intel, and more.
          </p>

          <div className="space-y-3">
            <Input
              type="email"
              placeholder="Enter your email to check access"
              value={inputEmail}
              onChange={(e) => setInputEmail(e.target.value)}
              className="h-12"
              data-testid="input-paywall-email"
            />
            
            <div className="flex gap-2">
              <Button 
                variant="outline"
                className="flex-1 h-12"
                onClick={handleCheckAccess}
                disabled={!inputEmail || isChecking}
                data-testid="button-check-access"
              >
                {isChecking ? "Checking..." : "Check Access"}
              </Button>
              <Button 
                className="flex-1 h-12 bg-primary hover:bg-primary/90"
                onClick={handleSubscribe}
                data-testid="button-subscribe-paywall"
              >
                <Crown className="h-4 w-4 mr-2" />
                Subscribe
              </Button>
            </div>
          </div>

          <div className="border-t pt-4">
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Crown className="h-4 w-4 text-primary" />
              <span>Only $8.99/week - Cancel anytime</span>
            </div>
          </div>

          <Button 
            variant="ghost" 
            className="w-full"
            onClick={() => setLocation("/pricing")}
            data-testid="link-view-pricing"
          >
            View Pricing Details <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
