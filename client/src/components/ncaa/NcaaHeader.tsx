import { cn } from "@/lib/utils";
import { Trophy, Calendar, Crown, Settings, User } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PositionBadge } from "./PositionBadge";

interface NcaaHeaderProps {
  userName?: string;
  userPosition?: string;
  userSchool?: string;
  recruitingPoints?: number;
  season?: string;
  isPremium?: boolean;
  onEditProfile?: () => void;
  className?: string;
}

export function NcaaHeader({
  userName = "Player",
  userPosition = "ATH",
  userSchool = "",
  recruitingPoints = 0,
  season = "2025",
  isPremium = false,
  onEditProfile,
  className
}: NcaaHeaderProps) {
  return (
    <header className={cn("flex items-center justify-between py-4 px-6 bg-card/50 border-b border-border backdrop-blur-sm", className)}>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center">
            <Trophy className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-heading font-bold tracking-wider text-foreground">
              CFB PIPELINE
            </h1>
            <p className="text-xs text-muted-foreground">Recruiting Command Center</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="hidden md:flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary/50 border border-border">
          <Trophy className="h-4 w-4 text-yellow-400" />
          <span className="text-xs text-muted-foreground">Recruiting Points</span>
          <span className="text-lg font-heading font-bold text-yellow-400" data-testid="recruiting-points">
            {recruitingPoints.toLocaleString()}
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary/50 border border-border">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Season</span>
          <span className="text-lg font-heading font-bold text-foreground" data-testid="season">
            {season}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <PositionBadge position={userPosition} />
            <div className="hidden sm:block text-right">
              <p className="text-sm font-semibold text-foreground">{userName}</p>
              <p className="text-xs text-muted-foreground">{userSchool || "Free Agent"}</p>
            </div>
          </div>
          
          <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center border border-border">
            <User className="h-5 w-5 text-muted-foreground" />
          </div>

          {isPremium ? (
            <Badge className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-black border-0 font-bold">
              <Crown className="h-3 w-3 mr-1" /> PLUS
            </Badge>
          ) : (
            <Link href="/pricing">
              <Button size="sm" className="bg-yellow-500 hover:bg-yellow-600 text-black font-bold" data-testid="button-upgrade-plus">
                <Crown className="h-3 w-3 mr-1" /> PLUS
              </Button>
            </Link>
          )}

          <Button 
            variant="outline" 
            size="icon" 
            onClick={onEditProfile}
            className="border-border hover:border-primary/50"
            data-testid="button-settings"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}

export default NcaaHeader;
