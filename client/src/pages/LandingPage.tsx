
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, ArrowRight } from "lucide-react";
import headsetImage from "@/assets/coaches-corner.jpg";
import { motion } from "framer-motion";

export default function LandingPage() {
  const [, setLocation] = useLocation();

  const handleLogin = () => {
    setLocation("/dashboard");
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="h-20 border-b border-border sticky top-0 z-50 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto px-6 h-full flex items-center justify-between">
          <div className="font-heading text-3xl font-bold tracking-wider text-foreground">
            CFB <span className="text-primary">PIPELINE</span>
          </div>
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              className="hidden md:flex font-medium text-muted-foreground hover:text-foreground"
              onClick={handleLogin}
            >
              Sign In
            </Button>
            <Button 
              className="bg-primary text-primary-foreground font-bold px-8 hover:bg-primary/90"
              onClick={handleLogin}
            >
              Login
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-20 lg:py-32 overflow-hidden">
        <div className="container mx-auto px-6 relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div 
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-8"
            >
              <h1 className="text-5xl lg:text-7xl font-heading font-bold leading-none text-foreground">
                Your Path to the <br />
                <span className="text-gold-gradient">Roster Starts Here.</span>
              </h1>
              <p className="text-xl text-muted-foreground leading-relaxed max-w-lg">
                The "Zillow for College Football Roster Spots." Connect with coaches, track portal windows, and find your perfect fit in the new era of college football.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <Button 
                  size="lg" 
                  className="h-14 px-8 text-lg font-bold bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/20"
                  onClick={handleLogin}
                >
                  Build Your Free Profile <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </div>

              <div className="flex items-center gap-6 text-sm text-muted-foreground pt-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  <span>500+ Active Coaches</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  <span>Real-time Portal Intel</span>
                </div>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8 }}
              className="relative"
            >
              <div className="absolute -inset-4 bg-gradient-to-tr from-primary/20 to-transparent rounded-full blur-3xl -z-10" />
              <img 
                src={headsetImage} 
                alt="Coaches Corner Headset" 
                className="w-full max-w-xl mx-auto rounded-2xl shadow-2xl border border-border/50 hover:scale-[1.02] transition-transform duration-500"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 bg-secondary/30 border-t border-border">
        <div className="container mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard 
              title="Smart Coach Search" 
              description="Access direct contact info for 500+ coaches. Filter by division, conference, and priority level."
              delay={0}
            />
            <FeatureCard 
              title="Portal Intel" 
              description="Know exactly when windows open and close. Stay ahead of the competition with real-time alerts."
              delay={0.1}
            />
            <FeatureCard 
              title="Roster Opportunities" 
              description="Find schools that actually need your position. Don't waste time contacting full rooms."
              delay={0.2}
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-foreground py-12 text-background mt-auto">
        <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="font-heading text-2xl font-bold tracking-wider">
            CFB <span className="text-primary">PIPELINE</span>
          </div>
          <div className="text-sm text-slate-400">
            © 2025 CFB Pipeline. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ title, description, delay }: { title: string, description: string, delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay }}
    >
      <Card className="h-full border-border bg-background shadow-luxury hover:border-primary/50 transition-colors">
        <CardContent className="p-8 space-y-4">
          <div className="h-12 w-12 bg-primary/10 rounded-lg flex items-center justify-center">
            <CheckCircle2 className="h-6 w-6 text-primary" />
          </div>
          <h3 className="text-2xl font-heading font-bold text-foreground">{title}</h3>
          <p className="text-muted-foreground leading-relaxed">
            {description}
          </p>
        </CardContent>
      </Card>
    </motion.div>
  );
}
