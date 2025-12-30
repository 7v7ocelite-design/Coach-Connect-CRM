import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format, addDays } from "date-fns";
import {
  Pencil,
  Bell,
  Calendar as CalendarIcon,
  Save,
  Loader2,
  Twitter,
  Mail,
  Phone,
  Building2,
  Briefcase,
  StickyNote,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Coach {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  twitter?: string | null;
  phone?: string | null;
  schoolName?: string | null;
  positionTitle?: string | null;
  bio?: string | null;
  socialMedia?: string | null;
  divisionLevel?: string | null;
  conference?: string | null;
}

interface QuickEditCoachModalProps {
  coach: Coach;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCoachUpdated?: () => void;
}

const XIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

export default function QuickEditCoachModal({
  coach,
  open,
  onOpenChange,
  onCoachUpdated,
}: QuickEditCoachModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [twitterHandle, setTwitterHandle] = useState(coach.twitter || coach.socialMedia || "");
  const [email, setEmail] = useState(coach.email || "");
  const [phone, setPhone] = useState(coach.phone || "");
  const [positionTitle, setPositionTitle] = useState(coach.positionTitle || "");
  const [schoolName, setSchoolName] = useState(coach.schoolName || "");
  const [divisionLevel, setDivisionLevel] = useState(coach.divisionLevel || "");
  const [conference, setConference] = useState(coach.conference || "");
  const [notes, setNotes] = useState(coach.bio || "");

  const [reminderPreset, setReminderPreset] = useState<string>("");
  const [customDate, setCustomDate] = useState<Date | undefined>(undefined);
  const [reminderText, setReminderText] = useState(
    `Follow up with Coach ${coach.lastName}`
  );

  useEffect(() => {
    setTwitterHandle(coach.twitter || coach.socialMedia || "");
    setEmail(coach.email || "");
    setPhone(coach.phone || "");
    setPositionTitle(coach.positionTitle || "");
    setSchoolName(coach.schoolName || "");
    setDivisionLevel(coach.divisionLevel || "");
    setConference(coach.conference || "");
    setNotes(coach.bio || "");
    setReminderText(`Follow up with Coach ${coach.lastName}`);
  }, [coach]);

  const updateCoachMutation = useMutation({
    mutationFn: async (updates: Record<string, any>) => {
      const res = await fetch(`/api/coaches/${coach.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(updates),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to update coach");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coaches"] });
      queryClient.invalidateQueries({ queryKey: ["/api/coaches/search"] });
      toast({
        title: "Coach Updated",
        description: "Coach information has been saved.",
      });
      onCoachUpdated?.();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const createReminderMutation = useMutation({
    mutationFn: async (data: { coachId: string; taskText: string; reminderDate: Date }) => {
      const res = await fetch("/api/coach-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to create reminder");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coach-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/coach-tasks"] });
      toast({
        title: "Reminder Set",
        description: "You'll be reminded to follow up.",
      });
      setReminderPreset("");
      setCustomDate(undefined);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSaveCoach = () => {
    const updates: Record<string, any> = {};
    
    const newTwitter = twitterHandle.trim();
    if (newTwitter !== (coach.twitter || coach.socialMedia || "")) {
      updates.twitter = newTwitter.startsWith("@") ? newTwitter : newTwitter ? `@${newTwitter}` : null;
      updates.socialMedia = updates.twitter;
    }
    
    if (email !== (coach.email || "")) updates.email = email || null;
    if (phone !== (coach.phone || "")) updates.phone = phone || null;
    if (positionTitle !== (coach.positionTitle || "")) updates.positionTitle = positionTitle || null;
    if (schoolName !== (coach.schoolName || "")) updates.schoolName = schoolName || null;
    if (divisionLevel !== (coach.divisionLevel || "")) updates.divisionLevel = divisionLevel || null;
    if (conference !== (coach.conference || "")) updates.conference = conference || null;
    if (notes !== (coach.bio || "")) updates.bio = notes || null;

    if (Object.keys(updates).length === 0) {
      toast({
        title: "No Changes",
        description: "No changes were made to save.",
      });
      return;
    }

    updateCoachMutation.mutate(updates);
  };

  const getReminderDate = (): Date | null => {
    if (reminderPreset === "tomorrow") return addDays(new Date(), 1);
    if (reminderPreset === "3days") return addDays(new Date(), 3);
    if (reminderPreset === "week") return addDays(new Date(), 7);
    if (reminderPreset === "custom" && customDate) return customDate;
    return null;
  };

  const handleSetReminder = () => {
    const reminderDate = getReminderDate();
    if (!reminderDate) {
      toast({
        title: "Select a Date",
        description: "Please select when you want to be reminded.",
        variant: "destructive",
      });
      return;
    }

    if (!reminderText.trim()) {
      toast({
        title: "Add Reminder Text",
        description: "Please add a note for your reminder.",
        variant: "destructive",
      });
      return;
    }

    createReminderMutation.mutate({
      coachId: coach.id,
      taskText: reminderText,
      reminderDate,
    });
  };

  const coachName = `${coach.firstName} ${coach.lastName}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5 text-amber-600" />
            Edit Coach: {coachName}
          </DialogTitle>
          <DialogDescription>
            Update coach contact information or set a reminder to follow up.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="edit" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="edit" data-testid="tab-edit-coach">
              <Pencil className="h-4 w-4 mr-2" />
              Edit Info
            </TabsTrigger>
            <TabsTrigger value="reminder" data-testid="tab-set-reminder">
              <Bell className="h-4 w-4 mr-2" />
              Set Reminder
            </TabsTrigger>
          </TabsList>

          <TabsContent value="edit" className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="twitter" className="flex items-center gap-1">
                  <XIcon className="h-4 w-4" />
                  Twitter Handle
                </Label>
                <Input
                  id="twitter"
                  placeholder="@CoachSmith"
                  value={twitterHandle}
                  onChange={(e) => setTwitterHandle(e.target.value)}
                  data-testid="input-edit-twitter"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="flex items-center gap-1">
                  <Mail className="h-4 w-4" />
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="coach@school.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="input-edit-email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="flex items-center gap-1">
                  <Phone className="h-4 w-4" />
                  Phone
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="(555) 555-5555"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  data-testid="input-edit-phone"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="position" className="flex items-center gap-1">
                  <Briefcase className="h-4 w-4" />
                  Position/Title
                </Label>
                <Input
                  id="position"
                  placeholder="Wide Receivers Coach"
                  value={positionTitle}
                  onChange={(e) => setPositionTitle(e.target.value)}
                  data-testid="input-edit-position"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="school" className="flex items-center gap-1">
                  <Building2 className="h-4 w-4" />
                  School
                </Label>
                <Input
                  id="school"
                  placeholder="State University"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  data-testid="input-edit-school"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="division">Division</Label>
                <Select value={divisionLevel} onValueChange={setDivisionLevel}>
                  <SelectTrigger data-testid="select-edit-division">
                    <SelectValue placeholder="Select Division" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FBS">FBS</SelectItem>
                    <SelectItem value="FCS">FCS</SelectItem>
                    <SelectItem value="D2">Division II</SelectItem>
                    <SelectItem value="D3">Division III</SelectItem>
                    <SelectItem value="NAIA">NAIA</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="conference">Conference</Label>
                <Input
                  id="conference"
                  placeholder="SEC, Big Ten, etc."
                  value={conference}
                  onChange={(e) => setConference(e.target.value)}
                  data-testid="input-edit-conference"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="flex items-center gap-1">
                <StickyNote className="h-4 w-4" />
                Notes
              </Label>
              <Textarea
                id="notes"
                placeholder="Add notes about this coach..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                data-testid="input-edit-notes"
              />
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-edit"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveCoach}
                disabled={updateCoachMutation.isPending}
                className="bg-amber-600 hover:bg-amber-700"
                data-testid="button-save-coach"
              >
                {updateCoachMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="reminder" className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label>Remind me:</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={reminderPreset === "tomorrow" ? "default" : "outline"}
                  onClick={() => {
                    setReminderPreset("tomorrow");
                    setCustomDate(undefined);
                  }}
                  className={reminderPreset === "tomorrow" ? "bg-amber-600 hover:bg-amber-700" : ""}
                  data-testid="button-reminder-tomorrow"
                >
                  Tomorrow
                </Button>
                <Button
                  type="button"
                  variant={reminderPreset === "3days" ? "default" : "outline"}
                  onClick={() => {
                    setReminderPreset("3days");
                    setCustomDate(undefined);
                  }}
                  className={reminderPreset === "3days" ? "bg-amber-600 hover:bg-amber-700" : ""}
                  data-testid="button-reminder-3days"
                >
                  In 3 Days
                </Button>
                <Button
                  type="button"
                  variant={reminderPreset === "week" ? "default" : "outline"}
                  onClick={() => {
                    setReminderPreset("week");
                    setCustomDate(undefined);
                  }}
                  className={reminderPreset === "week" ? "bg-amber-600 hover:bg-amber-700" : ""}
                  data-testid="button-reminder-week"
                >
                  Next Week
                </Button>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant={reminderPreset === "custom" ? "default" : "outline"}
                      className={cn(
                        "justify-start text-left font-normal",
                        reminderPreset === "custom" && "bg-amber-600 hover:bg-amber-700"
                      )}
                      data-testid="button-reminder-custom"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {customDate ? format(customDate, "PPP") : "Custom Date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={customDate}
                      onSelect={(date) => {
                        setCustomDate(date);
                        setReminderPreset("custom");
                      }}
                      disabled={(date) => date < new Date()}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {getReminderDate() && (
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                <p className="text-sm text-amber-800">
                  <CalendarIcon className="h-4 w-4 inline mr-1" />
                  Reminder set for: <strong>{format(getReminderDate()!, "PPP")}</strong>
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="reminderText">Reminder note:</Label>
              <Textarea
                id="reminderText"
                placeholder="Follow up with Coach X about WR needs..."
                value={reminderText}
                onChange={(e) => setReminderText(e.target.value)}
                rows={2}
                data-testid="input-reminder-text"
              />
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-reminder"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSetReminder}
                disabled={createReminderMutation.isPending || !getReminderDate()}
                className="bg-amber-600 hover:bg-amber-700"
                data-testid="button-set-reminder"
              >
                {createReminderMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Bell className="h-4 w-4 mr-2" />
                )}
                Set Reminder
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
