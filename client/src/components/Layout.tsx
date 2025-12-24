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
  UserCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import NotificationBell from "@/components/NotificationBell";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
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

  const getUserInitials = () => {
    if (!user?.email) return '?';
    return user.email.charAt(0).toUpperCase();
  };

  const navItems = [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
    { label: "Coach Database", icon: Users, href: "/database" },
    { label: "Saved Coaches", icon: Heart, href: "/saved-coaches" },
    { label: "My Board", icon: ClipboardList, href: "/recruiting-board" },
    { label: "Opportunities", icon: Flame, href: "/opportunities" },
    { label: "Portal Intel", icon: Zap, href: "/intel" },
    { label: "Live News", icon: Radio, href: "/live-news" },
    { label: "Coach Map", icon: MapPin, href: "/map" },
    { label: "Find Your Fit", icon: Target, href: "/find-fit" },
    { label: "Eligibility Calculator", icon: Calculator, href: "/eligibility" },
    { label: "My Profile", icon: UserCircle, href: "/profile" },
    ...(isAdmin ? [{ label: "Admin & AI", icon: Settings, href: "/admin" }] : []),
  ];

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-sidebar border-r border-sidebar-border transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-auto",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="h-full flex flex-col">
          {/* Logo */}
          <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center">
                <Trophy className="h-5 w-5 text-white" />
              </div>
              <div className="font-heading text-xl font-bold tracking-wider">
                <span className="text-foreground">CFB</span>
                <span className="text-primary">PIPELINE</span>
              </div>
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
          <nav className="flex-1 px-3 py-6 space-y-1">
            {navItems.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <div 
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer group",
                      isActive 
                        ? "bg-sidebar-primary/10 text-sidebar-primary" 
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    <item.icon className={cn("h-5 w-5", isActive ? "text-sidebar-primary" : "text-muted-foreground group-hover:text-foreground")} />
                    {item.label}
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* User Profile */}
          <div className="p-4 border-t border-sidebar-border">
            {user ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9 border border-border">
                    <AvatarFallback className={hasActiveSubscription ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}>
                      {getUserInitials()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{user.email}</p>
                    <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                      {hasActiveSubscription ? (
                        <>
                          <Crown className="h-3 w-3 text-yellow-400" />
                          <span className="text-yellow-400">Premium</span>
                        </>
                      ) : 'Free Plan'}
                    </p>
                  </div>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="w-full justify-start text-muted-foreground hover:text-foreground hover:bg-secondary"
                  onClick={handleSignOut}
                  data-testid="button-signout"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            ) : (
              <Link href="/login">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full justify-start border-border hover:bg-secondary"
                  data-testid="button-sidebar-signin"
                >
                  <LogIn className="h-4 w-4 mr-2" />
                  Sign In
                </Button>
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-40 px-6 flex items-center justify-between">
          <Button 
            variant="ghost" 
            size="icon" 
            className="lg:hidden -ml-2 mr-2"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="flex-1 max-w-xl">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search for players, coaches, or schools..." 
                className="pl-9 bg-secondary/50 border-transparent focus:bg-background focus:border-primary/50 transition-all"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 ml-4">
            {user && <NotificationBell />}
            
            {user ? (
              hasActiveSubscription ? (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-primary/10 to-primary/5 rounded-full border border-primary/20">
                  <Crown className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium text-primary" data-testid="badge-premium">Premium</span>
                </div>
              ) : (
                <Link href="/pricing">
                  <Button size="sm" className="bg-primary hover:bg-primary/90" data-testid="button-upgrade-header">
                    <Crown className="h-3.5 w-3.5 mr-1.5" />
                    Upgrade
                  </Button>
                </Link>
              )
            ) : (
              <Link href="/login">
                <Button size="sm" variant="outline" data-testid="button-signin-header">
                  Sign In
                </Button>
              </Link>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6 overflow-y-auto">
          {children}
        </main>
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
