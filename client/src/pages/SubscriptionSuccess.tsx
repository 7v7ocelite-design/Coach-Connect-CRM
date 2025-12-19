import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

export default function SubscriptionSuccess() {
  const [, setLocation] = useLocation();
  const [countdown, setCountdown] = useState(5);
  const [planName, setPlanName] = useState("Pipeline Plus");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');
    
    if (sessionId?.includes('pro') || sessionId?.includes('Pro')) {
      setPlanName("Pipeline Pro");
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setLocation("/database");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [setLocation]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <Card className="max-w-md w-full text-center shadow-xl border-2 border-primary/20">
          <CardContent className="pt-12 pb-8 px-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
              className="mb-6"
            >
              <span className="text-7xl">🎉</span>
            </motion.div>

            <h1 className="text-3xl font-heading font-bold text-gray-900 mb-2" data-testid="text-success-title">
              Welcome to {planName}!
            </h1>
            
            <p className="text-lg text-gray-600 mb-4">
              Your subscription is now active
            </p>

            <p className="text-gray-600 mb-6">
              You now have access to all coach contacts
            </p>

            <div className="space-y-3">
              <Link href="/database">
                <Button className="w-full" size="lg" data-testid="button-start-exploring">
                  Start Exploring
                </Button>
              </Link>
            </div>

            <p className="text-sm text-gray-400 mt-4" data-testid="text-redirect-countdown">
              Redirecting in {countdown}...
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
