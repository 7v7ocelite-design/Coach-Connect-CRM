import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { XCircle, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";

export default function SubscriptionCancel() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Card className="max-w-md w-full text-center shadow-xl">
          <CardContent className="pt-12 pb-8 px-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
              className="mb-6"
            >
              <XCircle className="h-20 w-20 text-gray-400 mx-auto" />
            </motion.div>

            <h1 className="text-3xl font-heading font-bold text-gray-900 mb-2">
              Subscription Canceled
            </h1>
            
            <p className="text-lg text-gray-600 mb-6">
              No worries, you can upgrade anytime
            </p>

            <p className="text-sm text-gray-500 mb-8">
              Your free account is still active. You can continue to browse the coach database with limited access.
            </p>

            <div className="space-y-3">
              <Link href="/pricing">
                <Button className="w-full" size="lg" data-testid="button-back-to-pricing">
                  View Plans
                </Button>
              </Link>
              
              <Link href="/dashboard">
                <Button variant="outline" className="w-full" size="lg" data-testid="button-go-to-dashboard">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Go to Dashboard
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
