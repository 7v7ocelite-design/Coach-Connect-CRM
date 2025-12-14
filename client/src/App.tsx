
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SubscriptionProvider } from "@/components/Paywall";
import NotFound from "@/pages/not-found";
import LandingPage from "@/pages/LandingPage";
import Dashboard from "@/pages/Dashboard";
import CoachDatabase from "@/pages/CoachDatabase";
import Intel from "@/pages/Intel";
import Admin from "@/pages/Admin";
import AdminLogin from "@/pages/AdminLogin";
import Pricing from "@/pages/Pricing";
import PositionMatcher from "@/pages/PositionMatcher";
import PortalTracker from "@/pages/PortalTracker";

function Router() {
  return (
    <Switch>
      <Route path="/" component={LandingPage} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/database" component={CoachDatabase} />
      <Route path="/intel" component={Intel} />
      <Route path="/find-fit" component={PositionMatcher} />
      <Route path="/portal-tracker" component={PortalTracker} />
      <Route path="/admin" component={Admin} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SubscriptionProvider>
          <Toaster />
          <Router />
        </SubscriptionProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
