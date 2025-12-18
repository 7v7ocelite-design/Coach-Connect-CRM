import { useState } from "react";
import Layout from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Search,
  Filter,
  Mail,
  Phone,
  Twitter,
  MoreHorizontal,
  Lock,
  Pencil,
  BarChart3,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { type Coach } from "@shared/schema";
import ChatWidget from "@/components/ChatWidget";
import RosterAnalysisModal from "@/components/RosterAnalysisModal";

export default function CoachDatabase() {
  const [searchTerm, setSearchTerm] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [divisionFilter, setDivisionFilter] = useState("");
  const [positionFilter, setPositionFilter] = useState("");
  const [editCoach, setEditCoach] = useState<Coach | null>(null);
  const [rosterCoach, setRosterCoach] = useState<Coach | null>(null);
  const queryClient = useQueryClient();

  const { data: meData } = useQuery({
    queryKey: ["/api/me"],
    queryFn: async () => {
      const res = await fetch("/api/me", { credentials: "include" });
      return res.json();
    },
  });
  const hasActiveSubscription = meData?.hasActiveSubscription || false;
  const isAdmin = meData?.user?.isAdmin || false;

  const { data: searchResult, isLoading } = useQuery<{ total: number; coaches: Coach[] }>({
    queryKey: [
      "/api/coaches/search",
      searchTerm,
      stateFilter,
      divisionFilter,
      positionFilter,
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.append("q", searchTerm);
      if (stateFilter && stateFilter !== "all")
        params.append("state", stateFilter);
      if (divisionFilter && divisionFilter !== "all")
        params.append("division", divisionFilter);
      if (positionFilter && positionFilter !== "all")
        params.append("position", positionFilter);
      const res = await fetch(`/api/coaches/search?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch coaches");
      return res.json();
    },
  });
  
  const coaches = searchResult?.coaches || [];
  const totalCount = searchResult?.total || 0;

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Coach> }) => {
      const res = await fetch(`/api/coaches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update coach");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coaches/search"] });
    },
  });

  const handleSaveEdit = (data: { email: string; phone: string }) => {
    if (!editCoach) return;
    updateMutation.mutate({ id: editCoach.id, data });
    setEditCoach(null);
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-heading font-bold">Coach Database</h1>
            <p className="text-muted-foreground">
              Access premium contact information for FBS/FCS Staff
            </p>
          </div>
          {isAdmin && (
            <Button className="bg-foreground text-background hover:bg-foreground/90">
              Add New Coach
            </Button>
          )}
        </div>

        {/* Filter Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Division Filter */}
          <Select value={divisionFilter} onValueChange={setDivisionFilter}>
            <SelectTrigger data-testid="select-division">
              <SelectValue placeholder="All Divisions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Divisions</SelectItem>
              <SelectItem value="FBS">FBS</SelectItem>
              <SelectItem value="FCS">FCS</SelectItem>
              <SelectItem value="D2">D2</SelectItem>
              <SelectItem value="D3">D3</SelectItem>
              <SelectItem value="NAIA">NAIA</SelectItem>
              <SelectItem value="High Academic">High Academic</SelectItem>
            </SelectContent>
          </Select>

          {/* State Filter */}
          <Select value={stateFilter} onValueChange={setStateFilter}>
            <SelectTrigger data-testid="select-state">
              <SelectValue placeholder="All States" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All States</SelectItem>
              <SelectItem value="AL">Alabama</SelectItem>
              <SelectItem value="AK">Alaska</SelectItem>
              <SelectItem value="AZ">Arizona</SelectItem>
              <SelectItem value="AR">Arkansas</SelectItem>
              <SelectItem value="CA">California</SelectItem>
              <SelectItem value="CO">Colorado</SelectItem>
              <SelectItem value="CT">Connecticut</SelectItem>
              <SelectItem value="DE">Delaware</SelectItem>
              <SelectItem value="FL">Florida</SelectItem>
              <SelectItem value="GA">Georgia</SelectItem>
              <SelectItem value="HI">Hawaii</SelectItem>
              <SelectItem value="ID">Idaho</SelectItem>
              <SelectItem value="IL">Illinois</SelectItem>
              <SelectItem value="IN">Indiana</SelectItem>
              <SelectItem value="IA">Iowa</SelectItem>
              <SelectItem value="KS">Kansas</SelectItem>
              <SelectItem value="KY">Kentucky</SelectItem>
              <SelectItem value="LA">Louisiana</SelectItem>
              <SelectItem value="ME">Maine</SelectItem>
              <SelectItem value="MD">Maryland</SelectItem>
              <SelectItem value="MA">Massachusetts</SelectItem>
              <SelectItem value="MI">Michigan</SelectItem>
              <SelectItem value="MN">Minnesota</SelectItem>
              <SelectItem value="MS">Mississippi</SelectItem>
              <SelectItem value="MO">Missouri</SelectItem>
              <SelectItem value="MT">Montana</SelectItem>
              <SelectItem value="NE">Nebraska</SelectItem>
              <SelectItem value="NV">Nevada</SelectItem>
              <SelectItem value="NH">New Hampshire</SelectItem>
              <SelectItem value="NJ">New Jersey</SelectItem>
              <SelectItem value="NM">New Mexico</SelectItem>
              <SelectItem value="NY">New York</SelectItem>
              <SelectItem value="NC">North Carolina</SelectItem>
              <SelectItem value="ND">North Dakota</SelectItem>
              <SelectItem value="OH">Ohio</SelectItem>
              <SelectItem value="OK">Oklahoma</SelectItem>
              <SelectItem value="OR">Oregon</SelectItem>
              <SelectItem value="PA">Pennsylvania</SelectItem>
              <SelectItem value="RI">Rhode Island</SelectItem>
              <SelectItem value="SC">South Carolina</SelectItem>
              <SelectItem value="SD">South Dakota</SelectItem>
              <SelectItem value="TN">Tennessee</SelectItem>
              <SelectItem value="TX">Texas</SelectItem>
              <SelectItem value="UT">Utah</SelectItem>
              <SelectItem value="VT">Vermont</SelectItem>
              <SelectItem value="VA">Virginia</SelectItem>
              <SelectItem value="WA">Washington</SelectItem>
              <SelectItem value="WV">West Virginia</SelectItem>
              <SelectItem value="WI">Wisconsin</SelectItem>
              <SelectItem value="WY">Wyoming</SelectItem>
            </SelectContent>
          </Select>

          {/* Position Filter */}
          <Select value={positionFilter} onValueChange={setPositionFilter}>
            <SelectTrigger data-testid="select-position">
              <SelectValue placeholder="All Positions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Positions</SelectItem>
              <SelectItem value="Head Coach">Head Coach</SelectItem>
              <SelectItem value="Offensive Coordinator">Offensive Coordinator</SelectItem>
              <SelectItem value="Defensive Coordinator">Defensive Coordinator</SelectItem>
              <SelectItem value="Position Coach">Position Coach</SelectItem>
              <SelectItem value="Recruiting">Recruiting</SelectItem>
              <SelectItem value="Operations">Operations</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Search Bar */}
        <div className="flex gap-4 items-center bg-card p-4 rounded-xl shadow-luxury border border-border sticky top-20 z-10">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Smart search: Try 'D2', 'California', 'Head Coach', 'Smith Texas'..."
              className="pl-10 h-11 bg-secondary/30 border-transparent focus:bg-background"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              data-testid="input-search"
            />
          </div>
          {(searchTerm || stateFilter !== "" || divisionFilter !== "" || positionFilter !== "") && (
            <Button
              variant="ghost"
              className="h-11 px-4 text-muted-foreground hover:text-foreground"
              onClick={() => {
                setSearchTerm("");
                setStateFilter("");
                setDivisionFilter("");
                setPositionFilter("");
              }}
              data-testid="button-clear-filters"
            >
              Clear
            </Button>
          )}
        </div>

        {/* Results Count */}
        {!isLoading && (
          <div className="text-sm text-muted-foreground">
            Showing <span className="font-semibold text-foreground">{totalCount.toLocaleString()}</span> coaches
            {(searchTerm || stateFilter || divisionFilter || positionFilter) && " matching your criteria"}
          </div>
        )}

        {/* Coach Grid */}
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading coaches...
          </div>
        ) : coaches.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            No coaches found
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {coaches.map((coach, index) => (
              <CoachCard
                key={coach.id}
                coach={coach}
                index={index}
                onEdit={() => setEditCoach(coach)}
                onViewRoster={() => setRosterCoach(coach)}
                hasActiveSubscription={hasActiveSubscription}
                isAdmin={isAdmin}
              />
            ))}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <Dialog open={!!editCoach} onOpenChange={() => setEditCoach(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Coach Details</DialogTitle>
            <DialogDescription>
              Update contact information manually. Changes are saved to
              database.
            </DialogDescription>
          </DialogHeader>
          {editCoach && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                handleSaveEdit({
                  email: formData.get("email") as string,
                  phone: formData.get("phone") as string,
                });
              }}
            >
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="email" className="text-right">
                    Email
                  </Label>
                  <Input
                    id="email"
                    name="email"
                    defaultValue={editCoach.email || ""}
                    className="col-span-3"
                    data-testid="input-edit-email"
                  />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="phone" className="text-right">
                    Phone
                  </Label>
                  <Input
                    id="phone"
                    name="phone"
                    defaultValue={editCoach.phone || ""}
                    className="col-span-3"
                    data-testid="input-edit-phone"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" data-testid="button-save-coach">
                  Save changes
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Roster Analysis Modal */}
      <RosterAnalysisModal
        open={!!rosterCoach}
        onOpenChange={() => setRosterCoach(null)}
        schoolName={rosterCoach?.schoolName || ""}
        coachName={rosterCoach ? `${rosterCoach.firstName} ${rosterCoach.lastName}` : ""}
        hasActiveSubscription={hasActiveSubscription}
      />
      <ChatWidget />
    </Layout>
  );
}

function CoachCard({
  coach,
  index,
  onEdit,
  onViewRoster,
  hasActiveSubscription,
  isAdmin,
}: any) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
    >
      <Card className="h-full group hover:shadow-luxury transition-all duration-300 border-border hover:border-primary/50 overflow-hidden relative">
        <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-primary"
            onClick={onViewRoster}
            data-testid={`button-roster-${coach.id}`}
          >
            <BarChart3 className="h-4 w-4" />
          </Button>
          {isAdmin && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-primary"
              onClick={onEdit}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
        </div>

        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <Avatar className="h-16 w-16 border-2 border-border group-hover:border-primary transition-colors">
              <AvatarFallback className="bg-secondary text-secondary-foreground font-bold text-lg">
                {coach.firstName?.[0]}{coach.lastName?.[0]}
              </AvatarFallback>
            </Avatar>
            <div>
              <h3 className="font-bold text-lg leading-tight">{coach.firstName} {coach.lastName}</h3>
              <p className="text-primary font-medium text-sm">{coach.schoolName || "Unknown School"}</p>
              <div className="flex items-center gap-2 mt-1">
                <Badge
                  variant="secondary"
                  className="text-xs font-normal bg-secondary/50 text-muted-foreground border-transparent"
                >
                  {coach.divisionLevel || "N/A"}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  • {coach.positionTitle || "Staff"}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {hasActiveSubscription ? (
              <Button
                variant="outline"
                className="w-full justify-start h-10 border-border hover:border-primary/30 hover:bg-primary/5 group/btn"
              >
                <Mail className="mr-3 h-4 w-4 text-muted-foreground group-hover/btn:text-primary" />
                <span className="truncate">
                  {coach.email || "No Email Found"}
                </span>
              </Button>
            ) : (
              <a href="/pricing" className="block">
                <Button
                  variant="outline"
                  className="w-full justify-start h-10 border-border bg-secondary/20"
                >
                  <Lock className="mr-3 h-4 w-4 text-amber-500" />
                  <span className="italic text-muted-foreground">
                    Unlock Email
                  </span>
                </Button>
              </a>
            )}

            {hasActiveSubscription ? (
              <Button
                variant="outline"
                className="w-full justify-start h-10 border-border hover:border-primary/30 hover:bg-primary/5"
              >
                <Phone className="mr-3 h-4 w-4 text-emerald-600" />
                <span>{coach.phone || "No Phone"}</span>
              </Button>
            ) : (
              <a href="/pricing" className="block">
                <Button
                  variant="outline"
                  className="w-full justify-start h-10 border-border bg-secondary/20"
                >
                  <Lock className="mr-3 h-4 w-4 text-amber-500" />
                  <span className="italic text-muted-foreground">
                    Unlock Phone
                  </span>
                </Button>
              </a>
            )}
          </div>

          {hasActiveSubscription && coach.socialMedia ? (
            <div className="mt-4 pt-4 border-t border-border flex justify-between items-center">
              <span className="text-xs text-muted-foreground">Social</span>
              <a
                href={coach.socialMedia.startsWith("http") ? coach.socialMedia : `https://twitter.com/${coach.socialMedia.replace("@", "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-blue-500 flex items-center hover:underline"
              >
                <Twitter className="h-3 w-3 mr-1" /> {coach.socialMedia}
              </a>
            </div>
          ) : (
            !hasActiveSubscription && (
              <div className="mt-4 pt-4 border-t border-border flex justify-between items-center">
                <span className="text-xs text-muted-foreground">Social</span>
                <a
                  href="/pricing"
                  className="text-xs font-medium text-amber-500 flex items-center hover:underline"
                >
                  <Lock className="h-3 w-3 mr-1" /> Unlock
                </a>
              </div>
            )
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}
