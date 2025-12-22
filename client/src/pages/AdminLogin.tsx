import { useState } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, Loader2, AlertCircle } from "lucide-react";

export default function AdminLogin() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("[ADMIN LOGIN] Form submitted");
    console.log("[ADMIN LOGIN] Email entered:", email);
    setError("");
    
    // JavaScript validation
    if (!email.trim()) {
      setError("Please enter your email");
      return;
    }
    if (!password) {
      setError("Please enter your password");
      return;
    }
    
    setIsLoading(true);

    try {
      console.log("[ADMIN LOGIN] Sending request to /api/admin/login");
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      });

      console.log("[ADMIN LOGIN] Response status:", response.status);
      const data = await response.json();
      console.log("[ADMIN LOGIN] Response data:", data);

      if (!response.ok) {
        console.log("[ADMIN LOGIN] Login failed:", data.error);
        setError(data.error || "Login failed");
        return;
      }

      console.log("[REDIRECT] Login successful, redirecting to /admin/dashboard...");
      window.location.href = "/admin/dashboard";
    } catch (err) {
      console.error("[ADMIN LOGIN] Error:", err);
      setError("Failed to connect to server");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Layout>
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="w-full max-w-md border-gray-200 shadow-lg">
          <CardHeader className="text-center">
            <div className="mx-auto h-16 w-16 bg-[#D4A843]/10 rounded-full flex items-center justify-center mb-4">
              <Lock className="h-8 w-8 text-[#D4A843]" />
            </div>
            <CardTitle className="text-2xl font-heading">Admin Access</CardTitle>
            <CardDescription>
              Enter your credentials to access the admin workstation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div className="flex items-center gap-2 p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  {error}
                </div>
              )}
              
              <div className="space-y-2">
                <Label htmlFor="admin-email">Email</Label>
                <Input
                  id="admin-email"
                  name="admin-email"
                  type="text"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter admin email"
                  data-testid="input-admin-email"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="admin-password">Password</Label>
                <Input
                  id="admin-password"
                  name="admin-password"
                  type="password"
                  autoComplete="off"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  data-testid="input-admin-password"
                />
              </div>
              
              <Button 
                type="submit" 
                className="w-full bg-[#D4A843] text-white hover:bg-[#b58d33]"
                disabled={isLoading}
                data-testid="button-admin-login"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
