import { useState, createContext, useContext, ReactNode } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Lock, Crown, ArrowRight, LogIn, UserPlus } from "lucide-react";

interface AuthUser {
  id: string;
  email: string;
  isAdmin?: boolean;
}

interface SubscriptionContextType {
  user: AuthUser | null;
  hasActiveSubscription: boolean;
  isLoading: boolean;
  refetch: () => void;
}

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["/api/me"],
    queryFn: async () => {
      const res = await fetch("/api/me", { credentials: "include" });
      return res.json();
    },
    staleTime: 1000 * 60 * 5,
  });

  const user = data?.user || null;
  const hasActiveSubscription = data?.hasActiveSubscription || false;

  return (
    <SubscriptionContext.Provider value={{ 
      user,
      hasActiveSubscription,
      isLoading,
      refetch,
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
  const { user, hasActiveSubscription, isLoading, refetch } = useSubscription();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [, setLocation] = useLocation();

  const handleAuth = async (action: "login" | "register") => {
    if (!email || !password) {
      setError("Email and password are required");
      return;
    }
    if (action === "register" && password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch(`/api/auth/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Authentication failed");
        return;
      }

      refetch();
    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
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
          <CardTitle className="text-2xl font-heading">
            {user ? "Subscription Required" : "Premium Content"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {user ? (
            <>
              <p className="text-center text-muted-foreground">
                You're signed in as <strong>{user.email}</strong>, but you need an active subscription to access this content.
              </p>
              <Button 
                className="w-full h-12 bg-primary hover:bg-primary/90"
                onClick={() => setLocation("/pricing")}
                data-testid="button-subscribe-paywall"
              >
                <Crown className="h-4 w-4 mr-2" />
                Subscribe Now
              </Button>
            </>
          ) : (
            <>
              <p className="text-center text-muted-foreground">
                Sign in or create an account to access CFB Pipeline Pro features.
              </p>

              {error && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg text-center">
                  {error}
                </div>
              )}

              <div className="space-y-3">
                <Input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12"
                  data-testid="input-paywall-email"
                />
                <Input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12"
                  data-testid="input-paywall-password"
                />
                
                <div className="flex gap-2">
                  <Button 
                    variant="outline"
                    className="flex-1 h-12"
                    onClick={() => handleAuth("login")}
                    disabled={isSubmitting}
                    data-testid="button-login"
                  >
                    <LogIn className="h-4 w-4 mr-2" />
                    {isSubmitting && mode === "login" ? "Signing in..." : "Log in"}
                  </Button>
                  <Button 
                    className="flex-1 h-12 bg-primary hover:bg-primary/90"
                    onClick={() => handleAuth("register")}
                    disabled={isSubmitting}
                    data-testid="button-register"
                  >
                    <UserPlus className="h-4 w-4 mr-2" />
                    {isSubmitting && mode === "register" ? "Creating..." : "Create account"}
                  </Button>
                </div>
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Crown className="h-4 w-4 text-primary" />
                  <span>Only $8.99/week - Cancel anytime</span>
                </div>
              </div>
            </>
          )}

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
