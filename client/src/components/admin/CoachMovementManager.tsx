import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Search, ArrowRight, UserMinus, TrendingUp, Loader2 } from 'lucide-react';

interface Coach {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  schoolName: string | null;
  positionTitle: string | null;
}

interface CoachMovement {
  id: string;
  coachId: string;
  coachName: string;
  fromSchool: string | null;
  toSchool: string | null;
  fromPosition: string | null;
  toPosition: string | null;
  movementType: string;
  movementDate: string;
  source: string | null;
  notes: string | null;
}

export default function CoachMovementManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCoach, setSelectedCoach] = useState<Coach | null>(null);
  const [showResults, setShowResults] = useState(false);
  
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDepartureOpen, setIsDepartureOpen] = useState(false);
  
  const [transferForm, setTransferForm] = useState({ toSchool: '', toPosition: '', notes: '' });
  const [editForm, setEditForm] = useState({ schoolName: '', positionTitle: '', email: '', phone: '', recordMovement: false });
  const [departureNotes, setDepartureNotes] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const { data: searchResults, isLoading: searchLoading } = useQuery({
    queryKey: ['coach-search', debouncedSearch],
    queryFn: async () => {
      if (!debouncedSearch || debouncedSearch.length < 2) return [];
      const res = await fetch(`/api/coaches/search?q=${encodeURIComponent(debouncedSearch)}`, { credentials: 'include' });
      const data = await res.json();
      return (data.coaches || []).slice(0, 10) as Coach[];
    },
    enabled: debouncedSearch.length >= 2,
  });

  const { data: recentMovements, refetch: refetchMovements } = useQuery({
    queryKey: ['recent-movements'],
    queryFn: async () => {
      const res = await fetch('/api/coaching-movements?limit=10', { credentials: 'include' });
      const data = await res.json();
      return data.movements as CoachMovement[];
    },
  });

  const transferMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/record-movement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          coachId: selectedCoach?.id,
          toSchool: transferForm.toSchool,
          toPosition: transferForm.toPosition || undefined,
          movementType: 'transfer',
          notes: transferForm.notes || undefined,
        }),
      });
      if (!res.ok) throw new Error('Failed to record transfer');
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: 'Transfer Recorded', description: data.message });
      setIsTransferOpen(false);
      setTransferForm({ toSchool: '', toPosition: '', notes: '' });
      setSelectedCoach(null);
      refetchMovements();
      queryClient.invalidateQueries({ queryKey: ['coaches'] });
    },
    onError: () => toast({ title: 'Error', description: 'Failed to record transfer', variant: 'destructive' }),
  });

  const quickUpdateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/quick-update-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          coachId: selectedCoach?.id,
          schoolName: editForm.schoolName || undefined,
          positionTitle: editForm.positionTitle || undefined,
          email: editForm.email || undefined,
          phone: editForm.phone || undefined,
          recordMovement: editForm.recordMovement,
        }),
      });
      if (!res.ok) throw new Error('Failed to update coach');
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Coach Updated', description: 'Changes saved successfully' });
      setIsEditOpen(false);
      setSelectedCoach(null);
      refetchMovements();
      queryClient.invalidateQueries({ queryKey: ['coaches'] });
    },
    onError: () => toast({ title: 'Error', description: 'Failed to update coach', variant: 'destructive' }),
  });

  const departureMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/mark-departure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          coachId: selectedCoach?.id,
          notes: departureNotes || undefined,
        }),
      });
      if (!res.ok) throw new Error('Failed to mark departure');
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: 'Departure Recorded', description: data.message });
      setIsDepartureOpen(false);
      setDepartureNotes('');
      setSelectedCoach(null);
      refetchMovements();
      queryClient.invalidateQueries({ queryKey: ['coaches'] });
    },
    onError: () => toast({ title: 'Error', description: 'Failed to mark departure', variant: 'destructive' }),
  });

  const selectCoach = (coach: Coach) => {
    setSelectedCoach(coach);
    setSearchTerm('');
    setShowResults(false);
    setEditForm({
      schoolName: coach.schoolName || '',
      positionTitle: coach.positionTitle || '',
      email: coach.email || '',
      phone: coach.phone || '',
      recordMovement: false,
    });
  };

  const getMovementBadge = (type: string) => {
    switch (type) {
      case 'transfer': return <Badge className="bg-blue-500">Transfer</Badge>;
      case 'promotion': return <Badge className="bg-green-500">Promotion</Badge>;
      case 'departure': return <Badge className="bg-red-500">Departure</Badge>;
      case 'hire': return <Badge className="bg-purple-500">Hire</Badge>;
      default: return <Badge>{type}</Badge>;
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="w-5 h-5" />
            Manage Coach Movements
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Input
              placeholder="Search coaches by name..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setShowResults(true);
              }}
              onFocus={() => setShowResults(true)}
              data-testid="input-coach-search"
            />
            {showResults && searchTerm.length >= 2 && (
              <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-64 overflow-y-auto">
                {searchLoading ? (
                  <div className="p-4 text-center text-gray-500">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                    Searching...
                  </div>
                ) : searchResults && searchResults.length > 0 ? (
                  searchResults.map((coach) => (
                    <div
                      key={coach.id}
                      className="p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
                      onClick={() => selectCoach(coach)}
                      data-testid={`search-result-${coach.id}`}
                    >
                      <div className="font-medium">{coach.firstName} {coach.lastName}</div>
                      <div className="text-sm text-gray-500">
                        {coach.schoolName || 'No School'} - {coach.positionTitle || 'Unknown Position'}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center text-gray-500">No coaches found</div>
                )}
              </div>
            )}
          </div>

          {selectedCoach && (
            <Card className="bg-gray-50">
              <CardContent className="pt-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-lg font-bold" data-testid="selected-coach-name">
                      {selectedCoach.firstName} {selectedCoach.lastName}
                    </h3>
                    <p className="text-gray-600">{selectedCoach.schoolName || 'No School'}</p>
                    <p className="text-gray-500 text-sm">{selectedCoach.positionTitle || 'Unknown Position'}</p>
                    <p className="text-gray-400 text-sm">{selectedCoach.email}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedCoach(null)}>
                    Clear
                  </Button>
                </div>
                <div className="flex gap-2 mt-4">
                  <Button 
                    className="bg-blue-600 hover:bg-blue-700"
                    onClick={() => setIsTransferOpen(true)}
                    data-testid="btn-transfer"
                  >
                    <ArrowRight className="w-4 h-4 mr-1" /> Transfer
                  </Button>
                  <Button 
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => setIsEditOpen(true)}
                    data-testid="btn-promote"
                  >
                    <TrendingUp className="w-4 h-4 mr-1" /> Promote/Update
                  </Button>
                  <Button 
                    variant="destructive"
                    onClick={() => setIsDepartureOpen(true)}
                    data-testid="btn-departure"
                  >
                    <UserMinus className="w-4 h-4 mr-1" /> Mark Departed
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Coaching Changes</CardTitle>
        </CardHeader>
        <CardContent>
          {recentMovements && recentMovements.length > 0 ? (
            <div className="space-y-3">
              {recentMovements.map((movement) => (
                <div key={movement.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <span className="font-semibold">{movement.coachName}</span>
                    <div className="text-sm text-gray-600">
                      {movement.movementType === 'departure' ? (
                        <span>Departed from {movement.fromSchool || 'Unknown'}</span>
                      ) : (
                        <span>{movement.fromSchool || 'Unknown'} <ArrowRight className="w-3 h-3 inline" /> {movement.toSchool || 'Unknown'}</span>
                      )}
                    </div>
                    {movement.fromPosition !== movement.toPosition && movement.toPosition && (
                      <div className="text-xs text-gray-500">
                        {movement.fromPosition} → {movement.toPosition}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    {getMovementBadge(movement.movementType)}
                    <div className="text-xs text-gray-400 mt-1">{formatDate(movement.movementDate)}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">No recent movements recorded</p>
          )}
        </CardContent>
      </Card>

      <Dialog open={isTransferOpen} onOpenChange={setIsTransferOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Transfer</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>New School Name *</Label>
              <Input
                value={transferForm.toSchool}
                onChange={(e) => setTransferForm({ ...transferForm, toSchool: e.target.value })}
                placeholder="Enter new school"
                data-testid="input-transfer-school"
              />
            </div>
            <div>
              <Label>New Position Title</Label>
              <Input
                value={transferForm.toPosition}
                onChange={(e) => setTransferForm({ ...transferForm, toPosition: e.target.value })}
                placeholder="Enter new position (optional)"
                data-testid="input-transfer-position"
              />
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea
                value={transferForm.notes}
                onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                placeholder="Additional notes (optional)"
                data-testid="input-transfer-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTransferOpen(false)}>Cancel</Button>
            <Button
              onClick={() => transferMutation.mutate()}
              disabled={!transferForm.toSchool || transferMutation.isPending}
              data-testid="btn-confirm-transfer"
            >
              {transferMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Record Transfer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Quick Edit Coach</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>School Name</Label>
              <Input
                value={editForm.schoolName}
                onChange={(e) => setEditForm({ ...editForm, schoolName: e.target.value })}
                data-testid="input-edit-school"
              />
            </div>
            <div>
              <Label>Position Title</Label>
              <Input
                value={editForm.positionTitle}
                onChange={(e) => setEditForm({ ...editForm, positionTitle: e.target.value })}
                data-testid="input-edit-position"
              />
            </div>
            <div>
              <Label>Email</Label>
              <Input
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                data-testid="input-edit-email"
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                data-testid="input-edit-phone"
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="recordMovement"
                checked={editForm.recordMovement}
                onCheckedChange={(checked) => setEditForm({ ...editForm, recordMovement: checked as boolean })}
                data-testid="checkbox-record-movement"
              />
              <Label htmlFor="recordMovement" className="text-sm">Record as official movement</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)}>Cancel</Button>
            <Button
              onClick={() => quickUpdateMutation.mutate()}
              disabled={quickUpdateMutation.isPending}
              data-testid="btn-save-changes"
            >
              {quickUpdateMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDepartureOpen} onOpenChange={setIsDepartureOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Departure</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-gray-700">
              Mark <strong>{selectedCoach?.firstName} {selectedCoach?.lastName}</strong> as departed from{' '}
              <strong>{selectedCoach?.schoolName || 'their current school'}</strong>?
            </p>
            <div>
              <Label>Notes/Reason</Label>
              <Textarea
                value={departureNotes}
                onChange={(e) => setDepartureNotes(e.target.value)}
                placeholder="e.g., Resigned, Fired, Retired"
                data-testid="input-departure-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDepartureOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => departureMutation.mutate()}
              disabled={departureMutation.isPending}
              data-testid="btn-confirm-departure"
            >
              {departureMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Confirm Departure
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
