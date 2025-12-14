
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
  BarChart3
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
  DialogFooter
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { type Coach } from "@shared/schema";
import ChatWidget from "@/components/ChatWidget";
import RosterAnalysisModal from "@/components/RosterAnalysisModal";

export default function CoachDatabase() {
  const [searchTerm, setSearchTerm] = useState("");
  const [editCoach, setEditCoach] = useState<Coach | null>(null);
  const [rosterCoach, setRosterCoach] = useState<Coach | null>(null);
  const queryClient = useQueryClient();

  const userEmail = localStorage.getItem("cfb_user_email");
  const { data: subscriptionData } = useQuery({
    queryKey: ["subscription", userEmail],
    queryFn: async () => {
      if (!userEmail) return { hasActiveSubscription: false };
      const res = await fetch(`/api/subscription/check/${encodeURIComponent(userEmail)}`);
      return res.json();
    },
    enabled: !!userEmail,
  });
  const hasActiveSubscription = subscriptionData?.hasActiveSubscription || false;

  const { data: coaches = [], isLoading } = useQuery<Coach[]>({
    queryKey: ['/api/coaches', searchTerm],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm);
      const res = await fetch(`/api/coaches?${params}`);
      if (!res.ok) throw new Error('Failed to fetch coaches');
      return res.json();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Coach> }) => {
      const res = await fetch(`/api/coaches/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to update coach');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/coaches'] });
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
            <p className="text-muted-foreground">Access premium contact information for FBS/FCS Staff</p>
          </div>
          <Button className="bg-foreground text-background hover:bg-foreground/90">
             Add New Coach
          </Button>
        </div>

        {/* Search Bar */}
        <div className="flex gap-4 items-center bg-card p-4 rounded-xl shadow-luxury border border-border sticky top-20 z-10">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
            <Input 
              placeholder="Search by Name, School, or Position..." 
              className="pl-10 h-11 bg-secondary/30 border-transparent focus:bg-background"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button variant="outline" className="h-11 px-6 border-border hover:border-primary/50 hover:bg-primary/5">
            <Filter className="mr-2 h-4 w-4" /> Filters
          </Button>
        </div>

        {/* Coach Grid */}
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">Loading coaches...</div>
        ) : coaches.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">No coaches found</div>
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
              Update contact information manually. Changes are saved to database.
            </DialogDescription>
          </DialogHeader>
          {editCoach && (
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              handleSaveEdit({
                email: formData.get('email') as string,
                phone: formData.get('phone') as string,
              });
            }}>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="email" className="text-right">Email</Label>
                  <Input id="email" name="email" defaultValue={editCoach.email || ""} className="col-span-3" data-testid="input-edit-email" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="phone" className="text-right">Phone</Label>
                  <Input id="phone" name="phone" defaultValue={editCoach.phone || ""} className="col-span-3" data-testid="input-edit-phone" />
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" data-testid="button-save-coach">Save changes</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Roster Analysis Modal */}
      <RosterAnalysisModal
        open={!!rosterCoach}
        onOpenChange={() => setRosterCoach(null)}
        schoolName={rosterCoach?.school || ""}
        coachName={rosterCoach?.name || ""}
        hasActiveSubscription={hasActiveSubscription}
      />
      <ChatWidget />
    </Layout>
  );
}

function CoachCard({ coach, index, onEdit, onViewRoster, hasActiveSubscription }: any) {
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
          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary" onClick={onEdit}>
            <Pencil className="h-4 w-4" />
          </Button>
        </div>

        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <Avatar className="h-16 w-16 border-2 border-border group-hover:border-primary transition-colors">
              <AvatarFallback className="bg-secondary text-secondary-foreground font-bold text-lg">
                {coach.avatar}
              </AvatarFallback>
            </Avatar>
            <div>
              <h3 className="font-bold text-lg leading-tight">{coach.name}</h3>
              <p className="text-primary font-medium text-sm">{coach.school}</p>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="secondary" className="text-xs font-normal bg-secondary/50 text-muted-foreground border-transparent">
                  {coach.division}
                </Badge>
                <span className="text-xs text-muted-foreground">• {coach.position}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {hasActiveSubscription ? (
              <Button variant="outline" className="w-full justify-start h-10 border-border hover:border-primary/30 hover:bg-primary/5 group/btn">
                <Mail className="mr-3 h-4 w-4 text-muted-foreground group-hover/btn:text-primary" />
                <span className="truncate">{coach.email || "No Email Found"}</span>
              </Button>
            ) : (
              <a href="/pricing" className="block">
                <Button variant="outline" className="w-full justify-start h-10 border-border bg-secondary/20">
                  <Lock className="mr-3 h-4 w-4 text-amber-500" />
                  <span className="italic text-muted-foreground">Unlock Email</span>
                </Button>
              </a>
            )}
            
            {hasActiveSubscription ? (
              <Button variant="outline" className="w-full justify-start h-10 border-border hover:border-primary/30 hover:bg-primary/5">
                <Phone className="mr-3 h-4 w-4 text-emerald-600" />
                <span>{coach.phone || "No Phone"}</span>
              </Button>
            ) : (
              <a href="/pricing" className="block">
                <Button variant="outline" className="w-full justify-start h-10 border-border bg-secondary/20">
                  <Lock className="mr-3 h-4 w-4 text-amber-500" />
                  <span className="italic text-muted-foreground">Unlock Phone</span>
                </Button>
              </a>
            )}
          </div>

          {hasActiveSubscription && coach.twitter ? (
             <div className="mt-4 pt-4 border-t border-border flex justify-between items-center">
               <span className="text-xs text-muted-foreground">Social</span>
               <a href={`https://twitter.com/${coach.twitter.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-blue-500 flex items-center hover:underline">
                 <Twitter className="h-3 w-3 mr-1" /> {coach.twitter}
               </a>
             </div>
          ) : !hasActiveSubscription && (
            <div className="mt-4 pt-4 border-t border-border flex justify-between items-center">
              <span className="text-xs text-muted-foreground">Social</span>
              <a href="/pricing" className="text-xs font-medium text-amber-500 flex items-center hover:underline">
                <Lock className="h-3 w-3 mr-1" /> Unlock
              </a>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}
