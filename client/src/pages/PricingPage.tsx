import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, Loader2, Crown, Zap, Lock } from 'lucide-react';
import { useLocation, Link } from 'wouter';
import Layout from '@/components/Layout';
import { motion } from 'framer-motion';

const PRICE_ID = 'price_1RRMcPKSaXz9hfCqUcLTD08s';

const features = {
  free: [
    'View all 1,386+ coaches',
    'Search by school & position',
    'Filter by division & conference',
    'Basic coach information',
    'Recruiting opportunities alerts',
  ],
  premium: [
    'Everything in Free, plus:',
    'Direct email addresses',
    'Phone numbers',
    'Social media handles',
    'Priority support',
    'Export coach lists',
    'My Recruiting Board',
    'AI Recruiting Assistant',
  ],
};

export default function PricingPage() {
  const { user, hasActiveSubscription, loading } = useAuth();
  const [, setLocation] = useLocation();
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  const handleSubscribe = async () => {
    if (!user) {
      setLocation('/auth');
      return;
    }

    setCheckoutLoading(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ priceId: PRICE_ID }),
      });

      const data = await res.json();
      
      if (data.url) {
        window.location.href = data.url;
      } else {
        console.error('No checkout URL returned');
      }
    } catch (error) {
      console.error('Checkout error:', error);
    } finally {
      setCheckoutLoading(false);
    }
  };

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

  return (
    <Layout>
      <div className="py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h1 className="text-4xl md:text-5xl font-heading font-bold text-gray-900 mb-4">
            Unlock <span className="text-[#D4A843]">Premium Access</span>
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Get direct contact information for 1,386+ college football coaches and take control of your recruiting journey
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="h-full border-gray-200" data-testid="card-free">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-2xl">
                  <Zap className="h-6 w-6 text-gray-400" />
                  Free
                </CardTitle>
                <CardDescription>Perfect for getting started</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold">$0</span>
                  <span className="text-gray-500">/month</span>
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-3">
                  {features.free.map((feature, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <Check className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                      <span className="text-gray-600">{feature}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-2 text-gray-500">
                    <Lock className="h-4 w-4" />
                    <span className="text-sm">Contact info is hidden</span>
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                {!user ? (
                  <Link href="/auth" className="w-full">
                    <Button variant="outline" className="w-full" data-testid="button-free-signup">
                      Sign Up Free
                    </Button>
                  </Link>
                ) : (
                  <Button variant="outline" className="w-full" disabled>
                    Current Plan
                  </Button>
                )}
              </CardFooter>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="h-full border-2 border-[#D4A843] relative" data-testid="card-premium">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <Badge className="bg-[#D4A843] text-white px-4 py-1">
                  <Crown className="h-3 w-3 mr-1" />
                  MOST POPULAR
                </Badge>
              </div>
              <CardHeader className="pt-8">
                <CardTitle className="flex items-center gap-2 text-2xl">
                  <Crown className="h-6 w-6 text-[#D4A843]" />
                  Premium
                </CardTitle>
                <CardDescription>Full access to all coach contacts</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold">$19.99</span>
                  <span className="text-gray-500">/month</span>
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-3">
                  {features.premium.map((feature, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <Check className="h-5 w-5 text-[#D4A843] flex-shrink-0 mt-0.5" />
                      <span className={i === 0 ? "font-medium text-gray-900" : "text-gray-600"}>
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                {loading ? (
                  <Button className="w-full bg-[#D4A843]" disabled>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Loading...
                  </Button>
                ) : hasActiveSubscription ? (
                  <Button 
                    variant="outline" 
                    className="w-full border-[#D4A843] text-[#D4A843]"
                    onClick={handleManageSubscription}
                    data-testid="button-manage"
                  >
                    Manage Subscription
                  </Button>
                ) : (
                  <Button 
                    className="w-full bg-[#D4A843] hover:bg-[#b58d33]"
                    onClick={handleSubscribe}
                    disabled={checkoutLoading}
                    data-testid="button-subscribe"
                  >
                    {checkoutLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Loading...
                      </>
                    ) : (
                      'Get Premium Access'
                    )}
                  </Button>
                )}
              </CardFooter>
            </Card>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-16 text-center"
        >
          <h2 className="text-2xl font-heading font-bold mb-6">Trusted by Athletes Nationwide</h2>
          <div className="flex flex-wrap justify-center gap-8 text-gray-400">
            <div className="text-center">
              <div className="text-3xl font-bold text-gray-900">1,386+</div>
              <div className="text-sm">Verified Coaches</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-gray-900">130+</div>
              <div className="text-sm">FBS Schools</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-gray-900">128+</div>
              <div className="text-sm">FCS Schools</div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="mt-12 text-center text-sm text-gray-500"
        >
          <p>Cancel anytime. No hidden fees. Secure payment via Stripe.</p>
        </motion.div>
      </div>
    </Layout>
  );
}
