import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Target,
  Plus,
  Trash2,
  Edit,
  Loader2,
  School,
  AlertCircle,
  Check,
  Filter,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type PositionNeed = {
  id: number;
  schoolName: string | null;
  division: string | null;
  conference: string | null;
  state: string | null;
  position: string | null;
  needLevel: string | null;
  spotsAvailable: number | null;
  minGpa: string | null;
  scholarshipAvailable: boolean | null;
  reason: string | null;
  notes: string | null;
  isActive: boolean | null;
  createdAt: string | null;
};

const POSITIONS = [
  "QB", "RB", "WR", "TE", "OL", "OT", "OG", "C",
  "DL", "DE", "DT", "NT", "LB", "ILB", "OLB",
  "CB", "S", "FS", "SS", "DB", "K", "P", "LS", "ATH"
];

const DIVISIONS = ["FBS", "FCS", "D2", "D3", "NAIA", "JUCO"];

const NEED_LEVELS = [
  { value: "critical", label: "Critical", color: "bg-red-500" },
  { value: "high", label: "High", color: "bg-orange-500" },
  { value: "medium", label: "Medium", color: "bg-yellow-500" },
  { value: "low", label: "Low", color: "bg-green-500" },
];

const REASONS = [
  { value: "graduation", label: "Graduation" },
  { value: "transfer_out", label: "Transfer Out" },
  { value: "injury", label: "Injury" },
  { value: "depth", label: "Building Depth" },
];

export default function PositionNeedsAdmin() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [filterPosition, setFilterPosition] = useState<string>("all");
  const [filterDivision, setFilterDivision] = useState<string>("all");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: needs = [], isLoading } = useQuery<PositionNeed[]>({
    queryKey: ["/api/admin/position-needs"],
    queryFn: async () => {
      const res = await fetch("/api/admin/position-needs", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/position-needs/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
      toast({ title: "Position need deleted" });
    },
  });

  const filteredNeeds = needs.filter((need) => {
    if (filterPosition !== "all" && need.position !== filterPosition) return false;
    if (filterDivision !== "all" && need.division !== filterDivision) return false;
    return true;
  });

  const getNeedLevelBadge = (level: string | null) => {
    const config = NEED_LEVELS.find((n) => n.value === level) || NEED_LEVELS[2];
    return (
      <Badge className={`${config.color} text-white`}>
        {config.label}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Target className="h-6 w-6 text-[#D4A843]" />
            Position Needs Manager
          </h2>
          <p className="text-gray-600 text-sm mt-1">
            Manage school position needs for opportunity matching
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#D4A843] hover:bg-[#b58d33] text-white">
              <Plus className="h-4 w-4 mr-2" />
              Add Position Need
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add Position Need</DialogTitle>
              <DialogDescription>
                Add a school's position need for opportunity matching
              </DialogDescription>
            </DialogHeader>
            <AddPositionNeedForm onSuccess={() => {
              setIsAddDialogOpen(false);
              queryClient.invalidateQueries({ queryKey: ["/api/admin/position-needs"] });
            }} />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-4">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-gray-500" />
          <Select value={filterPosition} onValueChange={setFilterPosition}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Position" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Positions</SelectItem>
              {POSITIONS.map((pos) => (
                <SelectItem key={pos} value={pos}>{pos}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Select value={filterDivision} onValueChange={setFilterDivision}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Division" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Divisions</SelectItem>
            {DIVISIONS.map((div) => (
              <SelectItem key={div} value={div}>{div}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto text-sm text-gray-500">
          {filteredNeeds.length} of {needs.length} needs
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[#D4A843]" />
        </div>
      ) : filteredNeeds.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">
              No Position Needs
            </h3>
            <p className="text-gray-500 mb-4">
              Add position needs to enable opportunity matching for athletes.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredNeeds.map((need) => (
            <Card key={need.id} className="hover:border-[#D4A843]/50 transition-colors">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <School className="h-5 w-5 text-gray-600" />
                      <h3 className="font-bold text-lg">{need.schoolName}</h3>
                      {getNeedLevelBadge(need.needLevel)}
                      <Badge variant="outline">{need.position}</Badge>
                      {need.division && (
                        <Badge variant="secondary">{need.division}</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      {need.conference && <span>{need.conference}</span>}
                      {need.state && <span>{need.state}</span>}
                      {need.spotsAvailable && (
                        <span className="text-green-600 font-medium">
                          {need.spotsAvailable} spot{need.spotsAvailable > 1 ? "s" : ""} available
                        </span>
                      )}
                      {need.scholarshipAvailable && (
                        <span className="text-[#D4A843] font-medium">Scholarship</span>
                      )}
                      {need.reason && (
                        <span className="text-gray-500">
                          {REASONS.find(r => r.value === need.reason)?.label || need.reason}
                        </span>
                      )}
                    </div>
                    {need.notes && (
                      <p className="text-sm text-gray-500 mt-2">{need.notes}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => deleteMutation.mutate(need.id)}
                      disabled={deleteMutation.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function AddPositionNeedForm({ onSuccess }: { onSuccess: () => void }) {
  const [formData, setFormData] = useState({
    schoolName: "",
    division: "",
    conference: "",
    state: "",
    position: "",
    needLevel: "high",
    spotsAvailable: 1,
    minGpa: "",
    scholarshipAvailable: false,
    reason: "",
    notes: "",
  });
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch("/api/admin/position-needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Position need created!" });
      onSuccess();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.schoolName || !formData.position) {
      toast({ title: "Error", description: "School and position are required", variant: "destructive" });
      return;
    }
    createMutation.mutate(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="schoolName">School Name *</Label>
          <Input
            id="schoolName"
            value={formData.schoolName}
            onChange={(e) => setFormData({ ...formData, schoolName: e.target.value })}
            placeholder="e.g., Texas Tech"
          />
        </div>
        <div>
          <Label htmlFor="position">Position *</Label>
          <Select value={formData.position} onValueChange={(v) => setFormData({ ...formData, position: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select position" />
            </SelectTrigger>
            <SelectContent>
              {POSITIONS.map((pos) => (
                <SelectItem key={pos} value={pos}>{pos}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="division">Division</Label>
          <Select value={formData.division} onValueChange={(v) => setFormData({ ...formData, division: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select division" />
            </SelectTrigger>
            <SelectContent>
              {DIVISIONS.map((div) => (
                <SelectItem key={div} value={div}>{div}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="conference">Conference</Label>
          <Input
            id="conference"
            value={formData.conference}
            onChange={(e) => setFormData({ ...formData, conference: e.target.value })}
            placeholder="e.g., Big 12"
          />
        </div>
        <div>
          <Label htmlFor="state">State</Label>
          <Input
            id="state"
            value={formData.state}
            onChange={(e) => setFormData({ ...formData, state: e.target.value })}
            placeholder="e.g., TX"
          />
        </div>
        <div>
          <Label htmlFor="needLevel">Need Level</Label>
          <Select value={formData.needLevel} onValueChange={(v) => setFormData({ ...formData, needLevel: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NEED_LEVELS.map((level) => (
                <SelectItem key={level.value} value={level.value}>{level.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="spotsAvailable">Spots Available</Label>
          <Input
            id="spotsAvailable"
            type="number"
            min={1}
            value={formData.spotsAvailable}
            onChange={(e) => setFormData({ ...formData, spotsAvailable: parseInt(e.target.value) || 1 })}
          />
        </div>
        <div>
          <Label htmlFor="minGpa">Minimum GPA</Label>
          <Input
            id="minGpa"
            value={formData.minGpa}
            onChange={(e) => setFormData({ ...formData, minGpa: e.target.value })}
            placeholder="e.g., 2.5"
          />
        </div>
        <div>
          <Label htmlFor="reason">Reason</Label>
          <Select value={formData.reason} onValueChange={(v) => setFormData({ ...formData, reason: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select reason" />
            </SelectTrigger>
            <SelectContent>
              {REASONS.map((reason) => (
                <SelectItem key={reason.value} value={reason.value}>{reason.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 pt-6">
          <Switch
            id="scholarshipAvailable"
            checked={formData.scholarshipAvailable}
            onCheckedChange={(checked) => setFormData({ ...formData, scholarshipAvailable: checked })}
          />
          <Label htmlFor="scholarshipAvailable">Scholarship Available</Label>
        </div>
      </div>
      <div>
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          placeholder="Additional details about this position need..."
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={createMutation.isPending} className="bg-[#D4A843] hover:bg-[#b58d33] text-white">
          {createMutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Check className="h-4 w-4 mr-2" />
          )}
          Add Position Need
        </Button>
      </div>
    </form>
  );
}
