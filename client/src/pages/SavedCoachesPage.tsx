import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Trash2, Search, Users, ArrowUpDown, GraduationCap, Heart, MessageSquare, Clock, CheckCircle2, Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { Link } from 'wouter';
import Layout from '@/components/Layout';
import CoachContactButtons from '@/components/CoachContactButtons';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const STATUS_OPTIONS = [
  { value: 'researching', label: 'Researching', color: 'bg-gray-100 text-gray-700' },
  { value: 'not_contacted', label: 'Not Contacted', color: 'bg-blue-100 text-blue-700' },
  { value: 'contacted', label: 'Contacted', color: 'bg-yellow-100 text-yellow-700' },
  { value: 'responded', label: 'Responded', color: 'bg-green-100 text-green-700' },
  { value: 'meeting_scheduled', label: 'Meeting Scheduled', color: 'bg-purple-100 text-purple-700' },
];

interface SavedCoach {
  id: string;
  coachId: string;
  status?: string;
  notes?: string;
  priority?: string;
  lastContact?: string;
  coach: {
    id: string;
    name: string;
    firstName?: string;
    lastName?: string;
    school: string;
    schoolName?: string;
    position: string;
    positionTitle?: string;
    email?: string;
    phone?: string;
    twitter?: string;
  };
  savedAt: string;
  createdAt: string;
}

export default function SavedCoachesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [statusFilter, setStatusFilter] = useState('all');
  const [coachToRemove, setCoachToRemove] = useState<SavedCoach | null>(null);
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
  const [editingNotes, setEditingNotes] = useState<{ [key: string]: string }>({});

  const { data: savedCoaches, isLoading } = useQuery({
    queryKey: ['saved-coaches'],
    queryFn: async () => {
      const res = await fetch('/api/saved-coaches', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch saved coaches');
      return res.json();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ coachId, updates }: { coachId: string; updates: { status?: string; notes?: string } }) => {
      const res = await fetch(`/api/saved-coaches/${coachId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(updates),
      });
      if (!res.ok) throw new Error('Failed to update');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-coaches'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update coach', variant: 'destructive' });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (coachId: string) => {
      const res = await fetch(`/api/saved-coaches/${coachId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to remove coach');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-coaches'] });
      queryClient.invalidateQueries({ queryKey: ['saved-coach-ids'] });
      toast({ title: 'Coach removed from saved list' });
      setCoachToRemove(null);
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to remove coach', variant: 'destructive' });
    },
  });

  const getCoachName = (coach: SavedCoach['coach']) => {
    if (coach.name) return coach.name;
    if (coach.firstName && coach.lastName) return `${coach.firstName} ${coach.lastName}`;
    return 'Unknown Coach';
  };

  const getSchool = (coach: SavedCoach['coach']) => coach.school || coach.schoolName || 'Unknown School';
  const getPosition = (coach: SavedCoach['coach']) => coach.position || coach.positionTitle || 'Staff';

  const getStatusInfo = (status?: string) => {
    return STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];
  };

  const toggleNotes = (id: string) => {
    setExpandedNotes(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleStatusChange = (coachId: string, newStatus: string) => {
    updateMutation.mutate({ coachId, updates: { status: newStatus } });
    toast({ title: 'Status updated' });
  };

  const handleNotesBlur = (coachId: string) => {
    const notes = editingNotes[coachId];
    if (notes !== undefined) {
      updateMutation.mutate({ coachId, updates: { notes } });
      setEditingNotes(prev => {
        const next = { ...prev };
        delete next[coachId];
        return next;
      });
    }
  };

  const filteredAndSorted = () => {
    if (!savedCoaches || !Array.isArray(savedCoaches)) return [];
    
    let filtered = savedCoaches.filter((saved: SavedCoach) => {
      const name = getCoachName(saved.coach).toLowerCase();
      const school = getSchool(saved.coach).toLowerCase();
      const query = searchQuery.toLowerCase();
      const matchesSearch = name.includes(query) || school.includes(query);
      const coachStatus = saved.status || 'researching';
      const matchesStatus = statusFilter === 'all' || coachStatus === statusFilter;
      return matchesSearch && matchesStatus;
    });

    filtered.sort((a: SavedCoach, b: SavedCoach) => {
      let compareA: string | number = '';
      let compareB: string | number = '';

      switch (sortBy) {
        case 'name':
          compareA = getCoachName(a.coach).toLowerCase();
          compareB = getCoachName(b.coach).toLowerCase();
          break;
        case 'school':
          compareA = getSchool(a.coach).toLowerCase();
          compareB = getSchool(b.coach).toLowerCase();
          break;
        case 'position':
          compareA = getPosition(a.coach).toLowerCase();
          compareB = getPosition(b.coach).toLowerCase();
          break;
        case 'status':
          const statusOrder = STATUS_OPTIONS.map(s => s.value);
          compareA = statusOrder.indexOf(a.status || 'researching');
          compareB = statusOrder.indexOf(b.status || 'researching');
          break;
        case 'date':
          compareA = new Date(a.savedAt || a.createdAt).getTime();
          compareB = new Date(b.savedAt || b.createdAt).getTime();
          break;
      }

      if (sortOrder === 'asc') {
        return compareA < compareB ? -1 : compareA > compareB ? 1 : 0;
      } else {
        return compareA > compareB ? -1 : compareA < compareB ? 1 : 0;
      }
    });

    return filtered;
  };

  const coaches = filteredAndSorted();

  return (
    <Layout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-heading font-bold text-[#1a1a1a]">My Saved Coaches</h1>
            <p className="text-muted-foreground">
              {isLoading ? 'Loading...' : `You have ${coaches.length} coaches saved`}
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or school..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-search-saved"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]" data-testid="select-status-filter">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {STATUS_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[180px]" data-testid="select-sort-by">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="school">School</SelectItem>
              <SelectItem value="position">Position</SelectItem>
              <SelectItem value="status">Status</SelectItem>
              <SelectItem value="date">Date Saved</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            data-testid="btn-toggle-sort"
          >
            <ArrowUpDown className={`h-4 w-4 transition-transform ${sortOrder === 'desc' ? 'rotate-180' : ''}`} />
          </Button>
          <span className="text-sm text-muted-foreground">
            {sortOrder === 'asc' ? 'A-Z' : 'Z-A'}
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4 space-y-3">
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-1/3" />
                  <div className="flex gap-2 pt-2">
                    <Skeleton className="h-8 w-8 rounded" />
                    <Skeleton className="h-8 w-8 rounded" />
                    <Skeleton className="h-8 w-8 rounded" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : coaches.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-20 w-20 bg-gray-100 rounded-full flex items-center justify-center mb-6">
                <Heart className="h-10 w-10 text-gray-400" />
              </div>
              <h3 className="text-xl font-semibold mb-2">You haven't saved any coaches yet</h3>
              <p className="text-muted-foreground mb-6 max-w-md">
                Browse the Coach Database to find and save coaches you want to track. 
                You'll get notified when they make a move.
              </p>
              <Link href="/database">
                <Button className="bg-[#D4A843] hover:bg-[#C49933]" data-testid="btn-browse-coaches">
                  <Users className="mr-2 h-4 w-4" />
                  Browse Coaches
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {coaches.map((saved: SavedCoach) => {
              const statusInfo = getStatusInfo(saved.status);
              const isExpanded = expandedNotes.has(saved.id);
              return (
                <Card 
                  key={saved.id} 
                  className="group hover:shadow-md transition-shadow"
                  data-testid={`card-saved-coach-${saved.coachId}`}
                >
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-bold truncate" data-testid={`text-coach-name-${saved.coachId}`}>
                          {getCoachName(saved.coach)}
                        </h3>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <GraduationCap className="h-3.5 w-3.5 flex-shrink-0" />
                          <span className="truncate">{getSchool(saved.coach)}</span>
                        </div>
                        <p className="text-sm text-[#D4A843] font-medium mt-1">
                          {getPosition(saved.coach)}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-red-500 hover:bg-red-50"
                        onClick={() => setCoachToRemove(saved)}
                        data-testid={`btn-remove-${saved.coachId}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <Select 
                        value={saved.status || 'researching'} 
                        onValueChange={(val) => handleStatusChange(saved.coachId, val)}
                      >
                        <SelectTrigger className="w-[160px] h-8 text-xs" data-testid={`select-status-${saved.coachId}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_OPTIONS.map(opt => (
                            <SelectItem key={opt.value} value={opt.value}>
                              <span className={`px-2 py-0.5 rounded text-xs ${opt.color}`}>{opt.label}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {saved.lastContact && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          <span>Last: {formatDistanceToNow(new Date(saved.lastContact), { addSuffix: true })}</span>
                        </div>
                      )}
                    </div>

                    <div className="mb-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-muted-foreground w-full justify-between"
                        onClick={() => toggleNotes(saved.id)}
                        data-testid={`btn-notes-${saved.coachId}`}
                      >
                        <span className="flex items-center gap-1">
                          <MessageSquare className="h-3 w-3" />
                          {saved.notes ? 'View Notes' : 'Add Notes'}
                        </span>
                        {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </Button>
                      {isExpanded && (
                        <Textarea
                          placeholder="Add notes about this coach..."
                          className="mt-2 text-sm min-h-[80px]"
                          value={editingNotes[saved.coachId] ?? saved.notes ?? ''}
                          onChange={(e) => setEditingNotes({ ...editingNotes, [saved.coachId]: e.target.value })}
                          onBlur={() => handleNotesBlur(saved.coachId)}
                          data-testid={`textarea-notes-${saved.coachId}`}
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t">
                      <CoachContactButtons 
                        coach={{
                          firstName: saved.coach.firstName || saved.coach.name?.split(' ')[0] || '',
                          lastName: saved.coach.lastName || saved.coach.name?.split(' ').slice(1).join(' ') || '',
                          email: saved.coach.email,
                          twitter: saved.coach.twitter,
                          phone: saved.coach.phone,
                          schoolName: saved.coach.school || saved.coach.schoolName,
                        }}
                        size="sm"
                        showLabels={false}
                      />
                      <span className="text-xs text-muted-foreground ml-auto">
                        Saved {formatDistanceToNow(new Date(saved.savedAt || saved.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <AlertDialog open={!!coachToRemove} onOpenChange={() => setCoachToRemove(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove from saved?</AlertDialogTitle>
              <AlertDialogDescription>
                Remove {coachToRemove ? getCoachName(coachToRemove.coach) : ''} from your saved coaches list? 
                You won't receive notifications about their movements anymore.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel data-testid="btn-cancel-remove">Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => coachToRemove && removeMutation.mutate(coachToRemove.coachId)}
                className="bg-red-600 hover:bg-red-700"
                data-testid="btn-confirm-remove"
              >
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
}
