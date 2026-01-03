
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SubscriptionProvider } from "@/components/Paywall";
import { useEffect } from "react";
import { trackPageView } from "./lib/analytics";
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
import RecruitingBoard from "@/pages/RecruitingBoard";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminUsers from "@/pages/AdminUsers";
import AdminSync from "@/pages/AdminSync";
import AdminOpportunities from "@/pages/AdminOpportunities";
import AdminDuplicates from "@/pages/AdminDuplicates";
import AdminLeads from "@/pages/AdminLeads";
import Opportunities from "@/pages/Opportunities";
import { AuthProvider } from "./context/AuthContext";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import SubscriptionSuccess from "@/pages/SubscriptionSuccess";
import SubscriptionCancel from "@/pages/SubscriptionCancel";
import SavedCoachesPage from "@/pages/SavedCoachesPage";
import PortalAdvisor from "@/pages/PortalAdvisor";
import LiveNews from "@/pages/LiveNews";
import MapView from "@/pages/MapView";
import EligibilityCalculator from "@/pages/EligibilityCalculator";
import PlayerProfile from "@/pages/PlayerProfile";
import MyOpportunities from "@/pages/MyOpportunities";
import MyBoard from "@/pages/MyBoard";
import ProfileWizard from "@/pages/ProfileWizard";
import AdminUserDetail from "@/pages/AdminUserDetail";
import AdminDepthCharts from "@/pages/AdminDepthCharts";
import AdminOutreach from "@/pages/AdminOutreach";
import AdminSettings from "@/pages/AdminSettings";
import AdminAnalytics from "@/pages/AdminAnalytics";
import DepthCharts from "@/pages/DepthCharts";
import About from "@/pages/About";

function PageTracker() {
  const [location] = useLocation();
  
  useEffect(() => {
    trackPageView(location);
  }, [location]);
  
  return null;
}

function Router() {
  return (
    <>
    <PageTracker />
    <Switch>
      <Route path="/" component={LandingPage} />
      <Route path="/about" component={About} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/database" component={CoachDatabase} />
      <Route path="/depth-charts" component={DepthCharts} />
      <Route path="/coaches" component={CoachDatabase} />
      <Route path="/recruiting-board" component={RecruitingBoard} />
      <Route path="/saved-coaches" component={SavedCoachesPage} />
      <Route path="/my-board" component={MyBoard} />
      <Route path="/intel" component={Intel} />
      <Route path="/live-news" component={LiveNews} />
      {/* Map hidden until coordinates are set up in Supabase */}
      {/* <Route path="/map" component={MapView} /> */}
      <Route path="/find-fit" component={PositionMatcher} />
      <Route path="/eligibility" component={EligibilityCalculator} />
      <Route path="/profile/wizard" component={ProfileWizard} />
      <Route path="/profile" component={PlayerProfile} />
      <Route path="/portal-tracker" component={PortalTracker} />
      <Route path="/portal-advisor" component={PortalAdvisor} />
      <Route path="/my-opportunities" component={MyOpportunities} />
      <Route path="/admin" component={Admin} />
      <Route path="/admin/dashboard" component={AdminDashboard} />
      <Route path="/admin/users" component={AdminUsers} />
      <Route path="/admin/users/:id" component={AdminUserDetail} />
      <Route path="/admin/sync" component={AdminSync} />
      <Route path="/admin/opportunities" component={AdminOpportunities} />
      <Route path="/admin/duplicates" component={AdminDuplicates} />
      <Route path="/admin/leads" component={AdminLeads} />
      <Route path="/admin/depth-charts" component={AdminDepthCharts} />
      <Route path="/admin/outreach" component={AdminOutreach} />
      <Route path="/admin/settings" component={AdminSettings} />
      <Route path="/admin/analytics" component={AdminAnalytics} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/opportunities" component={Opportunities} />
      <Route path="/login" component={LoginPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/subscription/success" component={SubscriptionSuccess} />
      <Route path="/subscription/cancel" component={SubscriptionCancel} />
      <Route component={NotFound} />
    </Switch>
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <SubscriptionProvider>
            <Toaster />
            <Router />
          </SubscriptionProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;
