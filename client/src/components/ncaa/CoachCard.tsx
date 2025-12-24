import { cn } from "@/lib/utils";
import { Mail, Phone, ExternalLink, Heart, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OvrBadge } from "./OvrBadge";
import { StarRating } from "./StarRating";
import { StatPills } from "./StatPills";
import { PositionBadge } from "./PositionBadge";
import { DivisionBadge } from "./DivisionBadge";
import { InterestBar } from "./InterestBar";

interface CoachCardProps {
  id: string;
  name: string;
  school: string;
  conference?: string;
  division?: string;
  position?: string;
  email?: string;
  phone?: string;
  twitter?: string;
  ovrRating?: number;
  starRating?: number;
  interestLevel?: number;
  stats?: { label: string; value: string | number }[];
  isSaved?: boolean;
  onSave?: () => void;
  onViewProfile?: () => void;
  onRecruit?: () => void;
  className?: string;
}

function calculateOvr(coach: Partial<CoachCardProps>): number {
  let base = 70;
  if (coach.email) base += 8;
  if (coach.phone) base += 5;
  if (coach.twitter) base += 4;
  if (coach.conference) base += 3;
  if (coach.division === "FBS") base += 5;
  else if (coach.division === "FCS") base += 3;
  return Math.min(99, base);
}

function calculateStars(division?: string): number {
  if (division === "FBS") return 5;
  if (division === "FCS") return 4;
  if (division === "D2") return 3;
  return 3;
}

export function CoachCard({
  id,
  name,
  school,
  conference,
  division,
  position,
  email,
  phone,
  twitter,
  ovrRating,
  starRating,
  interestLevel = 75,
  stats,
  isSaved = false,
  onSave,
  onViewProfile,
  onRecruit,
  className
}: CoachCardProps) {
  const computedOvr = ovrRating ?? calculateOvr({ email, phone, twitter, conference, division });
  const computedStars = starRating ?? calculateStars(division);
  
  const defaultStats = [
    { label: "EXP", value: "-" },
    { label: "NET", value: email ? "+" : "-" },
    { label: "RCH", value: phone || twitter ? "+" : "-" },
  ];

  return (
    <div className={cn("game-card", className)} data-testid={`coach-card-${id}`}>
      <div className="game-card-header flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="text-lg font-heading font-bold text-foreground tracking-wide">{name}</h3>
            <StarRating rating={computedStars} size="sm" />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-primary font-medium">{school}</span>
            {conference && (
              <>
                <span className="text-muted-foreground">•</span>
                <span className="text-muted-foreground">{conference}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 mt-2">
            {division && <DivisionBadge division={division} />}
            {position && <PositionBadge position={position} />}
          </div>
        </div>
        
        <OvrBadge rating={computedOvr} size="md" />
      </div>

      <div className="game-card-body space-y-4">
        <StatPills stats={stats || defaultStats} />
        
        <InterestBar percentage={interestLevel} />

        <div className="flex gap-2">
          <Button
            variant={isSaved ? "default" : "outline"}
            size="sm"
            onClick={onSave}
            className={cn(
              "flex-1",
              isSaved 
                ? "bg-red-500 hover:bg-red-600 text-white border-0" 
                : "border-border hover:border-primary/50"
            )}
            data-testid={`button-save-coach-${id}`}
          >
            <Heart className={cn("h-4 w-4 mr-1", isSaved && "fill-current")} />
            {isSaved ? "Saved" : "Save"}
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={onViewProfile}
            className="flex-1 border-border hover:border-primary/50"
            data-testid={`button-details-${id}`}
          >
            <Eye className="h-4 w-4 mr-1" />
            Details
          </Button>
          
          <Button
            size="sm"
            onClick={onRecruit}
            className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground"
            data-testid={`button-recruit-${id}`}
          >
            <Mail className="h-4 w-4 mr-1" />
            Recruit
          </Button>
        </div>
      </div>
    </div>
  );
}

export default CoachCard;
