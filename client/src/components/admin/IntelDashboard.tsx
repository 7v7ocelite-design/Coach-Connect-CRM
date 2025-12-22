import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { RefreshCw, Check, X, Edit, ExternalLink, Brain, Download, ArrowRight, Play, Square, Zap } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';

interface IntelExtraction {
  id: string;
  sourceTweetId: string | null;
  extractionType: string;
  coachName: string | null;
  playerName: string | null;
  fromSchool: string | null;
  toSchool: string | null;
  position: string | null;
  confidenceScore: number | null;
  rawAiResponse: string | null;
  status: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export default function IntelDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingIntel, setEditingIntel] = useState<IntelExtraction | null>(null);
  const [editForm, setEditForm] = useState({
    coachName: '',
    fromSchool: '',
    toSchool: '',
    position: '',
    movementType: 'transfer',
  });

  const { data: pendingData, isLoading, refetch } = useQuery({
    queryKey: ['intel-pending'],
    queryFn: async () => {
      const res = await fetch('/api/intel/pending', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 30000,
  });

  const { data: twitterStatus } = useQuery({
    queryKey: ['twitter-status'],
    queryFn: async () => {
      const res = await fetch('/api/twitter/status', { credentials: 'include' });
      return res.json();
    },
  });

  const { data: schedulerStatus, refetch: refetchScheduler } = useQuery({
    queryKey: ['scheduler-status'],
    queryFn: async () => {
      const res = await fetch('/api/intel/scheduler/status', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 10000,
  });

  const startSchedulerMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/intel/scheduler/start', { method: 'POST', credentials: 'include' });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Scheduler Started', description: 'Auto-fetch is now running' });
      refetchScheduler();
    },
  });

  const stopSchedulerMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/intel/scheduler/stop', { method: 'POST', credentials: 'include' });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Scheduler Stopped', description: 'Auto-fetch has been paused' });
      refetchScheduler();
    },
  });

  const runNowMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/intel/scheduler/run-now', { method: 'POST', credentials: 'include' });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ 
        title: 'Cycle Complete', 
        description: `Fetched ${data.results?.twitterResults?.newTweets || 0} tweets, found ${data.results?.aiResults?.relevant || 0} relevant intel` 
      });
      queryClient.invalidateQueries({ queryKey: ['intel-pending'] });
      queryClient.invalidateQueries({ queryKey: ['twitter-status'] });
      refetchScheduler();
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to run intel cycle', variant: 'destructive' });
    },
  });

  const fetchTweetsMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/twitter/fetch', { 
        method: 'POST', 
        credentials: 'include' 
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: 'Success', description: data.message || 'Tweets fetched!' });
      queryClient.invalidateQueries({ queryKey: ['twitter-status'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to fetch tweets', variant: 'destructive' });
    },
  });

  const processAiMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/intel/process', { 
        method: 'POST', 
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 10 }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ 
        title: 'AI Processing Complete', 
        description: `${data.results?.relevant || 0} relevant, ${data.results?.notRelevant || 0} not relevant` 
      });
      queryClient.invalidateQueries({ queryKey: ['intel-pending'] });
      queryClient.invalidateQueries({ queryKey: ['twitter-status'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'AI processing failed', variant: 'destructive' });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (intel: IntelExtraction) => {
      await fetch(`/api/intel/${intel.id}/approve`, { 
        method: 'POST', 
        credentials: 'include' 
      });
      
      if (['coach_move', 'hire', 'departure'].includes(intel.extractionType)) {
        await fetch('/api/admin/record-movement', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            coachId: null,
            coachName: intel.coachName,
            fromSchool: intel.fromSchool,
            toSchool: intel.toSchool,
            position: intel.position,
            movementType: intel.extractionType === 'departure' ? 'departure' : 'transfer',
            source: 'twitter_intel',
          }),
        });
      }
    },
    onSuccess: () => {
      toast({ title: 'Approved', description: 'Intel approved and movement recorded' });
      queryClient.invalidateQueries({ queryKey: ['intel-pending'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/intel/${id}/reject`, { 
        method: 'POST', 
        credentials: 'include' 
      });
    },
    onSuccess: () => {
      toast({ title: 'Rejected', description: 'Intel marked as rejected' });
      queryClient.invalidateQueries({ queryKey: ['intel-pending'] });
    },
  });

  const pendingItems = pendingData?.extractions || [];

  const getTypeBadgeColor = (type: string) => {
    switch (type) {
      case 'coach_move': return 'bg-blue-500';
      case 'player_transfer': return 'bg-purple-500';
      case 'hire': return 'bg-green-500';
      case 'departure': return 'bg-red-500';
      case 'promotion': return 'bg-yellow-500';
      default: return 'bg-gray-500';
    }
  };

  const getConfidenceColor = (score: number) => {
    if (score >= 0.8) return 'text-green-600';
    if (score >= 0.5) return 'text-yellow-600';
    return 'text-red-600';
  };

  const openEditModal = (intel: IntelExtraction) => {
    setEditForm({
      coachName: intel.coachName || '',
      fromSchool: intel.fromSchool || '',
      toSchool: intel.toSchool || '',
      position: intel.position || '',
      movementType: intel.extractionType === 'departure' ? 'departure' : 'transfer',
    });
    setEditingIntel(intel);
  };

  const handleEditSave = async () => {
    if (!editingIntel) return;
    
    const updatedIntel = {
      ...editingIntel,
      coachName: editForm.coachName,
      fromSchool: editForm.fromSchool,
      toSchool: editForm.toSchool,
      position: editForm.position,
      extractionType: editForm.movementType,
    };
    
    await approveMutation.mutateAsync(updatedIntel as IntelExtraction);
    setEditingIntel(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading font-bold">Intel Dashboard</h2>
          <p className="text-sm text-muted-foreground">
            Review AI-extracted coaching intelligence
          </p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => fetchTweetsMutation.mutate()}
            disabled={fetchTweetsMutation.isPending}
            data-testid="btn-fetch-tweets"
          >
            {fetchTweetsMutation.isPending ? (
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Fetch Tweets
          </Button>
          <Button 
            onClick={() => processAiMutation.mutate()}
            disabled={processAiMutation.isPending}
            className="bg-[#D4A843] hover:bg-[#C49933]"
            data-testid="btn-process-ai"
          >
            {processAiMutation.isPending ? (
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Brain className="mr-2 h-4 w-4" />
            )}
            Process with AI
          </Button>
        </div>
      </div>

      <Card className="border-[#D4A843]/30 bg-gradient-to-r from-[#D4A843]/5 to-transparent">
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${schedulerStatus?.isRunning ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
                <span className="font-medium">
                  Auto-Fetch: {schedulerStatus?.isRunning ? 'Running' : 'Stopped'}
                </span>
              </div>
              {schedulerStatus?.lastRunAt && (
                <span className="text-sm text-muted-foreground">
                  Last run: {formatDistanceToNow(new Date(schedulerStatus.lastRunAt), { addSuffix: true })}
                </span>
              )}
              {schedulerStatus?.nextRunAt && schedulerStatus?.isRunning && (
                <span className="text-sm text-muted-foreground">
                  Next: {format(new Date(schedulerStatus.nextRunAt), 'h:mm a')}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => runNowMutation.mutate()}
                disabled={runNowMutation.isPending}
                data-testid="btn-run-now"
              >
                {runNowMutation.isPending ? (
                  <RefreshCw className="mr-1 h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="mr-1 h-4 w-4" />
                )}
                Run Now
              </Button>
              {schedulerStatus?.isRunning ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => stopSchedulerMutation.mutate()}
                  disabled={stopSchedulerMutation.isPending}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  data-testid="btn-stop-scheduler"
                >
                  <Square className="mr-1 h-4 w-4" /> Stop
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => startSchedulerMutation.mutate()}
                  disabled={startSchedulerMutation.isPending}
                  className="bg-green-600 hover:bg-green-700"
                  data-testid="btn-start-scheduler"
                >
                  <Play className="mr-1 h-4 w-4" /> Start
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-yellow-600">{pendingItems.length}</p>
              <p className="text-sm text-muted-foreground">Pending Review</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-blue-600">{twitterStatus?.monitoredAccounts || 0}</p>
              <p className="text-sm text-muted-foreground">Monitored Accounts</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-purple-600">{twitterStatus?.unprocessedTweets || 0}</p>
              <p className="text-sm text-muted-foreground">Unprocessed Tweets</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Pending Intel</h3>
        <Button variant="ghost" size="sm" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4 mr-1" /> Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4">
          {[1, 2, 3].map(i => (
            <Card key={i} className="animate-pulse">
              <CardContent className="h-32" />
            </Card>
          ))}
        </div>
      ) : pendingItems.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Brain className="w-12 h-12 mx-auto text-gray-300 mb-4" />
            <p className="text-muted-foreground">No pending intel to review</p>
            <p className="text-sm text-muted-foreground mt-1">
              Fetch tweets and process with AI to see new intel
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {pendingItems.map((intel: IntelExtraction) => (
            <Card key={intel.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge className={`${getTypeBadgeColor(intel.extractionType)} text-white`}>
                        {intel.extractionType.replace('_', ' ')}
                      </Badge>
                      {intel.confidenceScore !== null && (
                        <span className={`text-sm font-medium ${getConfidenceColor(intel.confidenceScore)}`}>
                          {Math.round(intel.confidenceScore * 100)}% confidence
                        </span>
                      )}
                    </div>
                    
                    <h4 className="text-xl font-bold">
                      {intel.coachName || intel.playerName || 'Unknown'}
                    </h4>
                    
                    {(intel.fromSchool || intel.toSchool) && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <span>{intel.fromSchool || '?'}</span>
                        <ArrowRight className="h-4 w-4" />
                        <span>{intel.toSchool || '?'}</span>
                      </div>
                    )}
                    
                    {intel.position && (
                      <p className="text-sm text-muted-foreground">
                        Position: {intel.position}
                      </p>
                    )}
                    
                    <p className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(intel.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => openEditModal(intel)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button 
                      size="sm" 
                      variant="destructive"
                      onClick={() => rejectMutation.mutate(intel.id)}
                      disabled={rejectMutation.isPending}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                    <Button 
                      size="sm" 
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => approveMutation.mutate(intel)}
                      disabled={approveMutation.isPending}
                    >
                      <Check className="h-4 w-4 mr-1" /> Approve
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!editingIntel} onOpenChange={() => setEditingIntel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Intel Before Approving</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Coach Name</Label>
              <Input 
                value={editForm.coachName} 
                onChange={e => setEditForm(f => ({ ...f, coachName: e.target.value }))}
              />
            </div>
            <div>
              <Label>From School</Label>
              <Input 
                value={editForm.fromSchool} 
                onChange={e => setEditForm(f => ({ ...f, fromSchool: e.target.value }))}
              />
            </div>
            <div>
              <Label>To School</Label>
              <Input 
                value={editForm.toSchool} 
                onChange={e => setEditForm(f => ({ ...f, toSchool: e.target.value }))}
              />
            </div>
            <div>
              <Label>Position</Label>
              <Input 
                value={editForm.position} 
                onChange={e => setEditForm(f => ({ ...f, position: e.target.value }))}
              />
            </div>
            <div>
              <Label>Movement Type</Label>
              <Select 
                value={editForm.movementType} 
                onValueChange={v => setEditForm(f => ({ ...f, movementType: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="transfer">Transfer</SelectItem>
                  <SelectItem value="hire">Hire</SelectItem>
                  <SelectItem value="departure">Departure</SelectItem>
                  <SelectItem value="promotion">Promotion</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingIntel(null)}>Cancel</Button>
            <Button onClick={handleEditSave} className="bg-green-600 hover:bg-green-700">
              Save & Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
