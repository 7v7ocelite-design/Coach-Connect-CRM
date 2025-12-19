import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle } from "lucide-react";
import { motion } from "framer-motion";

export default function SubscriptionSuccess() {
  const [, setLocation] = useLocation();
  const [countdown, setCountdown] = useState(3);
  const [planName, setPlanName] = useState("Pipeline");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const priceId = params.get('price_id');
    
    if (priceId?.includes('Pro') || priceId === 'price_1SfpCCFfJcxG7QvglfkG0n5C') {
      setPlanName("Pipeline Pro");
    } else {
      setPlanName("Pipeline Plus");
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setLocation("/");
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
              <div className="relative inline-block">
                <span className="text-6xl">🎉</span>
              </div>
            </motion.div>

            <h1 className="text-3xl font-heading font-bold text-gray-900 mb-2" data-testid="text-success-title">
              Welcome to {planName}!
            </h1>
            
            <p className="text-lg text-gray-600 mb-6">
              Your subscription is now active
            </p>

            <div className="bg-primary/10 rounded-lg p-4 mb-6">
              <p className="text-primary font-semibold">
                You now have full access to:
              </p>
              <ul className="text-sm text-gray-600 mt-2 space-y-1">
                <li>1,600+ verified coach contacts</li>
                <li>Transfer Portal Intel</li>
                <li>AI Recruiting Assistant</li>
                <li>Priority Support</li>
              </ul>
            </div>

            <p className="text-sm text-gray-500" data-testid="text-redirect-countdown">
              Redirecting to your dashboard in {countdown}...
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
