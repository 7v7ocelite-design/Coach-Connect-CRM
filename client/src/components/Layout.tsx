import { useState } from "react";
import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Users, 
  Zap, 
  Briefcase, 
  Settings, 
  Menu,
  X,
  Search,
  Target,
  ClipboardList,
  Flame,
  LogOut,
  LogIn,
  Crown,
  Heart,
  Radio,
  Trophy,
  Gamepad2,
  MapPin,
  Calculator,
  UserCircle,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  BarChart3,
  Headphones
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import NotificationBell from "@/components/NotificationBell";
import { CountdownBanner } from "@/components/CountdownTimer";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const { user, hasActiveSubscription, signOut, loading: authLoading } = useAuth();

  const { data: adminStatus } = useQuery({
    queryKey: ["/api/admin/check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check", { credentials: "include" });
      return res.json();
    },
  });

  const isAdmin = adminStatus?.isAdmin || false;

  const handleSignOut = async () => {
    await signOut();
    setLocation('/');
  };

  const handleConciergeHelp = () => {
    const userName = user?.email?.split('@')[0] || 'User';
    const subject = encodeURIComponent(`Help with Recruiting Board - ${userName}`);
    const body = encodeURIComponent(`Hi CFB Pipeline Team,\n\nI need help with:\n\n[Please describe your question or issue]\n\nThank you!`);
    window.location.href = `mailto:support@cfbportal.live?subject=${subject}&body=${body}`;
  };

  const getUserInitials = () => {
    if (!user?.email) return '?';
    return user.email.charAt(0).toUpperCase();
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      setLocation(`/database?search=${encodeURIComponent(globalSearch.trim())}`);
    }
  };

  const navItems = [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
    { label: "My Opportunities", icon: Target, href: "/my-opportunities" },
    { label: "Coach Database", icon: Users, href: "/database" },
    { label: "Depth Charts", icon: BarChart3, href: "/depth-charts" },
    { label: "Research Insights", icon: Lightbulb, href: "/intel" },
    { label: "Saved Coaches", icon: Heart, href: "/saved-coaches" },
    { label: "My Board", icon: ClipboardList, href: "/recruiting-board" },
    { label: "Live News", icon: Radio, href: "/live-news" },
    // Map hidden until coordinates are set up in Supabase
    // { label: "School Map", icon: MapPin, href: "/database?view=map" },
    { label: "My Profile", icon: UserCircle, href: "/profile" },
    ...(isAdmin ? [{ label: "Settings", icon: Settings, href: "/admin" }] : []),
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Urgency Banner */}
      <CountdownBanner />
      
      <div className="flex flex-1">
      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed inset-y-0 left-0 z-50 bg-white border-r border-border transition-all duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-auto shadow-sm",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          sidebarCollapsed ? "w-16" : "w-64"
        )}
      >
        <div className="h-full flex flex-col">
          {/* Logo */}
          <div className="h-16 flex items-center px-4 border-b border-border/50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center shadow-md flex-shrink-0">
                <Trophy className="h-5 w-5 text-primary-foreground" />
              </div>
              {!sidebarCollapsed && (
                <div className="font-heading text-xl font-bold tracking-wider">
                  <span className="text-foreground">CFB</span>
                  <span className="text-primary">PIPELINE</span>
                </div>
              )}
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              className="ml-auto lg:hidden"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Nav */}
          <nav className="flex-1 px-2 py-4 space-y-1">
            {navItems.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <div 
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer group",
                      isActive 
                        ? "bg-primary text-primary-foreground shadow-sm" 
                        : "text-muted-foreground hover:bg-secondary hover:text-primary",
                      sidebarCollapsed && "justify-center px-2"
                    )}
                    title={sidebarCollapsed ? item.label : undefined}
                  >
                    <item.icon className={cn("h-5 w-5 flex-shrink-0", isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-primary")} />
                    {!sidebarCollapsed && item.label}
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Collapse Toggle - Desktop Only */}
          <div className="hidden lg:block px-2 py-2 border-t border-border/50">
            <Button 
              variant="ghost" 
              size="sm" 
              className="w-full justify-center text-muted-foreground hover:text-primary hover:bg-secondary"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            >
              {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </Button>
          </div>

          {/* User Profile */}
          <div className="p-3 border-t border-border/50">
            {user ? (
              <div className={cn("space-y-2", sidebarCollapsed && "flex flex-col items-center")}>
                <div className={cn("flex items-center gap-3", sidebarCollapsed && "justify-center")}>
                  <Avatar className="h-9 w-9 border-2 border-primary/20">
                    <AvatarFallback className={hasActiveSubscription ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}>
                      {getUserInitials()}
                    </AvatarFallback>
                  </Avatar>
                  {!sidebarCollapsed && (
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{user.email}</p>
                      <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                        {hasActiveSubscription ? (
                          <>
                            <Crown className="h-3 w-3 text-primary" />
                            <span className="text-primary">Premium</span>
                          </>
                        ) : 'Free Plan'}
                      </p>
                    </div>
                  )}
                </div>
                {!sidebarCollapsed && (
                  <>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="w-full justify-start text-[#2D6A4F] hover:text-[#2D6A4F] hover:bg-[#2D6A4F]/10"
                      onClick={handleConciergeHelp}
                      data-testid="button-concierge-help"
                    >
                      <Headphones className="h-4 w-4 mr-2" />
                      Concierge Help
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="w-full justify-start text-muted-foreground hover:text-primary hover:bg-secondary"
                      onClick={handleSignOut}
                      data-testid="button-signout"
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Sign Out
                    </Button>
                  </>
                )}
              </div>
            ) : (
              <Link href="/login">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className={cn("w-full border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground", sidebarCollapsed && "px-2")}
                  data-testid="button-sidebar-signin"
                >
                  <LogIn className="h-4 w-4" />
                  {!sidebarCollapsed && <span className="ml-2">Sign In</span>}
                </Button>
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header with Global Search */}
        <header className="h-16 border-b border-border bg-card sticky top-0 z-40 px-4 lg:px-6 flex items-center gap-4 shadow-sm">
          <Button 
            variant="ghost" 
            size="icon" 
            className="lg:hidden -ml-2"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-5 w-5 text-muted-foreground" />
          </Button>

          {/* Global Search */}
          <form onSubmit={handleGlobalSearch} className="flex-1 max-w-xl">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search coaches, schools, players..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                className="pl-10 bg-secondary border-border focus:border-primary focus:ring-primary/20"
                data-testid="input-global-search"
              />
            </div>
          </form>

          <div className="flex items-center gap-3">
            {user && <NotificationBell isAdmin={isAdmin} />}
            
            {user ? (
              hasActiveSubscription ? (
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-full border border-primary/20">
                  <Crown className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium text-primary" data-testid="badge-premium">Premium</span>
                </div>
              ) : (
                <Link href="/pricing">
                  <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-md" data-testid="button-upgrade-header">
                    <Crown className="h-3.5 w-3.5 mr-1.5" />
                    Upgrade
                  </Button>
                </Link>
              )
            ) : (
              <Link href="/login">
                <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground" data-testid="button-signin-header">
                  Sign In
                </Button>
              </Link>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
          {children}
        </main>
      </div>
      </div>

      {/* Overlay for mobile sidebar */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}
