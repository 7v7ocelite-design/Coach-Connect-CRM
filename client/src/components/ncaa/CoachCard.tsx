import { cn } from "@/lib/utils";
import { Mail, Phone, ExternalLink, Heart, Eye, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatPills } from "./StatPills";
import { PositionBadge } from "./PositionBadge";
import { DivisionBadge } from "./DivisionBadge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
  stats?: { label: string; value: string | number }[];
  isSaved?: boolean;
  teamNote?: string;
  onSave?: () => void;
  onViewProfile?: () => void;
  onRecruit?: () => void;
  onEmail?: () => void;
  className?: string;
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
  stats,
  isSaved = false,
  teamNote,
  onSave,
  onViewProfile,
  onRecruit,
  onEmail,
  className
}: CoachCardProps) {
  const handleEmailClick = () => {
    if (onEmail) {
      onEmail();
    } else if (onRecruit) {
      onRecruit();
    } else if (email) {
      window.location.href = `mailto:${email}`;
    }
  };
  const defaultStats = [
    { label: "EXP", value: "-" },
    { label: "NET", value: email ? "+" : "-" },
    { label: "RCH", value: phone || twitter ? "+" : "-" },
  ];

  return (
    <div className={cn("game-card", className)} data-testid={`coach-card-${id}`}>
      <div className="game-card-header flex items-start justify-between">
        <div className="flex-1">
          <h3 className="text-lg font-heading font-bold text-foreground tracking-wide mb-1">{name}</h3>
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
            {teamNote && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div 
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2D6A4F]/10 text-[#2D6A4F] text-xs font-medium cursor-help"
                    data-testid={`team-note-badge-${id}`}
                  >
                    <MessageSquare className="h-3 w-3" />
                    Team Note
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  <p className="text-sm">{teamNote}</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>
      </div>

      <div className="game-card-body space-y-4">
        <StatPills stats={stats || defaultStats} />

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
            onClick={handleEmailClick}
            disabled={!email && !onEmail && !onRecruit}
            className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50"
            data-testid={`button-email-${id}`}
          >
            <Mail className="h-4 w-4 mr-1" />
            {email ? "Email" : "Recruit"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default CoachCard;
