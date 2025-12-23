import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, Crown, Building2 } from "lucide-react";
import CoachContactButtons from "@/components/CoachContactButtons";

interface GM {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  twitter: string | null;
  schoolName: string | null;
  positionTitle: string | null;
  gmPriority: number | null;
  gmVerified: boolean | null;
}

function getPriorityLabel(priority: number | null): { label: string; color: string } {
  switch (priority) {
    case 1:
      return { label: "Primary GM", color: "bg-amber-100 text-amber-800" };
    case 2:
      return { label: "Operations", color: "bg-blue-100 text-blue-800" };
    case 3:
      return { label: "Recruiting", color: "bg-green-100 text-green-800" };
    default:
      return { label: "Staff", color: "bg-gray-100 text-gray-800" };
  }
}

export default function FeaturedGMs() {
  const { data: featuredGMs = [], isLoading } = useQuery<GM[]>({
    queryKey: ["/api/gm/featured"],
    staleTime: 60000,
  });

  if (isLoading) {
    return (
      <Card className="border-2 border-amber-200">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 font-bebas text-xl tracking-wide">
            <Crown className="h-5 w-5 text-amber-500" />
            Featured GMs & Directors
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (featuredGMs.length === 0) {
    return null;
  }

  return (
    <Card className="border-2 border-amber-200 bg-gradient-to-br from-white to-amber-50/30">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 font-bebas text-xl tracking-wide">
          <Crown className="h-5 w-5 text-amber-500" />
          Featured GMs & Directors
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Key personnel contacts for roster opportunities
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {featuredGMs.map((gm) => {
            const priority = getPriorityLabel(gm.gmPriority);
            
            return (
              <div
                key={gm.id}
                data-testid={`card-gm-${gm.id}`}
                className="relative p-4 rounded-lg border-2 border-amber-200 bg-white hover:border-amber-400 hover:shadow-md transition-all"
              >
                <div className="absolute -top-2 -right-2">
                  <Star className="h-6 w-6 text-amber-400 fill-amber-400" />
                </div>
                
                <div className="space-y-3">
                  <div>
                    <h3 className="font-semibold text-lg">
                      {gm.firstName} {gm.lastName}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {gm.positionTitle}
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{gm.schoolName}</span>
                  </div>
                  
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className={priority.color}>{priority.label}</Badge>
                    {gm.gmVerified && (
                      <Badge variant="outline" className="border-green-500 text-green-600">
                        Verified
                      </Badge>
                    )}
                  </div>
                  
                  <div className="pt-2 border-t">
                    <CoachContactButtons
                      coach={{
                        firstName: gm.firstName,
                        lastName: gm.lastName,
                        email: gm.email,
                        phone: gm.phone,
                        twitter: gm.twitter,
                        schoolName: gm.schoolName,
                      }}
                      size="sm"
                      showLabels={false}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
