import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { RefreshCw, Check, X, Edit, Brain, Download, ArrowRight, Play, Square, Zap, Plus, Trash2, Users, School, TrendingDown } from 'lucide-react';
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

interface TwitterAccount {
  id: string;
  username: string;
  displayName: string | null;
  accountType: string;
  isActive: boolean;
  tweetCount: number | null;
  lastFetchedAt: string | null;
  createdAt: string;
}

interface PortalEntry {
  id: string;
  playerName: string;
  position: string | null;
  fromSchool: string;
  toSchool: string | null;
  status: string;
  createdAt: string;
}

interface SchoolLosing {
  fromSchool: string;
  lossCount: number;
}

export default function IntelDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingIntel, setEditingIntel] = useState<IntelExtraction | null>(null);
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [newAccount, setNewAccount] = useState({ username: '', displayName: '', accountType: 'portal_news' });
  const [editForm, setEditForm] = useState({
    coachName: '',
    playerName: '',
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

  const { data: twitterAccounts, refetch: refetchAccounts, isError: accountsError } = useQuery({
    queryKey: ['twitter-accounts'],
    queryFn: async () => {
      const res = await fetch('/api/twitter/accounts', { credentials: 'include' });
      if (!res.ok) {
        throw new Error('Failed to fetch accounts');
      }
      const data = await res.json();
      if (data.error) {
        throw new Error(data.error);
      }
      return data;
    },
  });

  const { data: adminStats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const res = await fetch('/api/admin/stats', { credentials: 'include' });
      return res.json();
    },
  });

  const { data: portalStats } = useQuery({
    queryKey: ['portal-stats'],
    queryFn: async () => {
      const res = await fetch('/api/portal/stats', { credentials: 'include' });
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
      queryClient.invalidateQueries({ queryKey: ['twitter-accounts'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to fetch tweets', variant: 'destructive' });
    },
  });

  const aiNewsIngestMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/news/ai/ingest', { 
        method: 'POST', 
        credentials: 'include' 
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ 
        title: 'AI News Ingestion Complete', 
        description: `Processed ${data.tweetsProcessed || 0} tweets, ${data.articlesProcessed || 0} articles. Saved ${data.newsSaved || 0} new items.` 
      });
      queryClient.invalidateQueries({ queryKey: ['intel-pending'] });
      queryClient.invalidateQueries({ queryKey: ['news-ai'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to run AI news ingestion', variant: 'destructive' });
    },
  });

  const fcsNewsIngestMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/news/ai/ingest-fcs', { 
        method: 'POST', 
        credentials: 'include' 
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ 
        title: 'FCS News Ingestion Complete', 
        description: `Processed ${data.articlesProcessed || 0} articles. Saved ${data.newsSaved || 0} new FCS items.` 
      });
      queryClient.invalidateQueries({ queryKey: ['intel-pending'] });
      queryClient.invalidateQueries({ queryKey: ['news-ai'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to run FCS news ingestion', variant: 'destructive' });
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

  const addAccountMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/twitter/accounts', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAccount),
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: data.success ? 'Account Added' : 'Already Exists', description: data.message });
      refetchAccounts();
      setShowAddAccount(false);
      setNewAccount({ username: '', displayName: '', accountType: 'portal_news' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to add account', variant: 'destructive' });
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/twitter/accounts/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Account Removed' });
      refetchAccounts();
    },
  });

  const toggleAccountMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`/api/twitter/accounts/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });
      return res.json();
    },
    onSuccess: () => {
      refetchAccounts();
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
      
      if (intel.extractionType === 'player_transfer' && intel.playerName && intel.fromSchool) {
        await fetch('/api/portal/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            playerName: intel.playerName,
            position: intel.position,
            fromSchool: intel.fromSchool,
            toSchool: intel.toSchool,
            sourceTweetId: intel.sourceTweetId,
            sourceIntelId: intel.id,
          }),
        });
      }
    },
    onSuccess: () => {
      toast({ title: 'Approved', description: 'Intel approved and recorded' });
      queryClient.invalidateQueries({ queryKey: ['intel-pending'] });
      queryClient.invalidateQueries({ queryKey: ['portal-stats'] });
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
  const accounts = twitterAccounts?.accounts || [];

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
      playerName: intel.playerName || '',
      fromSchool: intel.fromSchool || '',
      toSchool: intel.toSchool || '',
      position: intel.position || '',
      movementType: intel.extractionType,
    });
    setEditingIntel(intel);
  };

  const handleEditSave = async () => {
    if (!editingIntel) return;
    
    const updatedIntel = {
      ...editingIntel,
      coachName: editForm.coachName,
      playerName: editForm.playerName,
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
            Review AI-extracted coaching intelligence and manage Twitter monitoring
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
          <Button 
            onClick={() => aiNewsIngestMutation.mutate()}
            disabled={aiNewsIngestMutation.isPending}
            className="bg-green-600 hover:bg-green-700"
            data-testid="btn-ai-news-ingest"
          >
            {aiNewsIngestMutation.isPending ? (
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Zap className="mr-2 h-4 w-4" />
            )}
            AI News Ingest
          </Button>
          <Button 
            onClick={() => fcsNewsIngestMutation.mutate()}
            disabled={fcsNewsIngestMutation.isPending}
            variant="outline"
            className="border-green-600 text-green-600 hover:bg-green-600/10"
            data-testid="btn-fcs-ingest"
          >
            {fcsNewsIngestMutation.isPending ? (
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <School className="mr-2 h-4 w-4" />
            )}
            FCS News
          </Button>
        </div>
      </div>

      {/* Scheduler Status */}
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

      {/* Database Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <Users className="h-8 w-8 mx-auto mb-2 text-blue-600" />
              <p className="text-3xl font-bold">{adminStats?.totalCoaches || 0}</p>
              <p className="text-sm text-muted-foreground">Total Coaches</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <School className="h-8 w-8 mx-auto mb-2 text-green-600" />
              <p className="text-3xl font-bold">{adminStats?.totalSchools || 0}</p>
              <p className="text-sm text-muted-foreground">Total Schools</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <Plus className="h-8 w-8 mx-auto mb-2 text-yellow-600" />
              <p className="text-3xl font-bold">{adminStats?.coachesAddedThisWeek || 0}</p>
              <p className="text-sm text-muted-foreground">Coaches This Week</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <TrendingDown className="h-8 w-8 mx-auto mb-2 text-purple-600" />
              <p className="text-3xl font-bold">{adminStats?.portalEntriesThisWeek || 0}</p>
              <p className="text-sm text-muted-foreground">Portal Entries This Week</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats Row */}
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

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="pending">Pending Intel ({pendingItems.length})</TabsTrigger>
          <TabsTrigger value="accounts">Manage Accounts ({accounts.length})</TabsTrigger>
          <TabsTrigger value="portal">Portal Tracker</TabsTrigger>
        </TabsList>

        {/* Pending Intel Tab */}
        <TabsContent value="pending" className="space-y-4">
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
        </TabsContent>

        {/* Manage Accounts Tab */}
        <TabsContent value="accounts" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Monitored Twitter Accounts</h3>
            <Button size="sm" onClick={() => setShowAddAccount(true)} data-testid="btn-add-account">
              <Plus className="h-4 w-4 mr-1" /> Add Account
            </Button>
          </div>

          {accountsError ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Users className="w-12 h-12 mx-auto text-red-300 mb-4" />
                <p className="text-red-600">Failed to load accounts</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => refetchAccounts()}>
                  Try Again
                </Button>
              </CardContent>
            </Card>
          ) : accounts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Users className="w-12 h-12 mx-auto text-gray-300 mb-4" />
                <p className="text-muted-foreground">No monitored accounts</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Add Twitter accounts to monitor for coaching news
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {accounts.map((account: TwitterAccount) => (
                <Card key={account.id} className={`${!account.isActive ? 'opacity-60' : ''}`}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div>
                          <p className="font-semibold">@{account.username}</p>
                          {account.displayName && (
                            <p className="text-sm text-muted-foreground">{account.displayName}</p>
                          )}
                        </div>
                        <Badge variant="outline">{account.accountType}</Badge>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right text-sm">
                          <p className="font-medium">{account.tweetCount || 0} tweets</p>
                          <p className="text-muted-foreground">
                            {account.lastFetchedAt 
                              ? `Last: ${formatDistanceToNow(new Date(account.lastFetchedAt), { addSuffix: true })}`
                              : 'Never fetched'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={account.isActive}
                            onCheckedChange={(checked) => toggleAccountMutation.mutate({ id: account.id, isActive: checked })}
                            data-testid={`switch-account-${account.id}`}
                          />
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => deleteAccountMutation.mutate(account.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            data-testid={`btn-delete-account-${account.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Portal Tracker Tab */}
        <TabsContent value="portal" className="space-y-4">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Schools Losing Players */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingDown className="h-5 w-5 text-red-500" />
                  Schools Losing Players (7 days)
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(portalStats?.schoolsLosing?.length || 0) === 0 ? (
                  <p className="text-muted-foreground text-center py-4">No portal activity this week</p>
                ) : (
                  <div className="space-y-2">
                    {portalStats?.schoolsLosing?.map((school: SchoolLosing, idx: number) => (
                      <div key={idx} className="flex items-center justify-between py-2 border-b last:border-0" data-testid={`school-losing-${idx}`}>
                        <span className="font-medium">{school.fromSchool}</span>
                        <Badge variant="destructive">{school.lossCount} players</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Portal Entries */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ArrowRight className="h-5 w-5 text-purple-500" />
                  Recent Portal Entries
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(portalStats?.recentEntries?.length || 0) === 0 ? (
                  <p className="text-muted-foreground text-center py-4">No recent entries</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {portalStats?.recentEntries?.slice(0, 10).map((entry: PortalEntry) => (
                      <div key={entry.id} className="py-2 border-b last:border-0" data-testid={`portal-entry-${entry.id}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{entry.playerName}</span>
                          {entry.position && <Badge variant="outline">{entry.position}</Badge>}
                        </div>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <span>{entry.fromSchool}</span>
                          <ArrowRight className="h-3 w-3" />
                          <span>{entry.toSchool || 'Unknown'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Add Account Dialog */}
      <Dialog open={showAddAccount} onOpenChange={setShowAddAccount}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Twitter Account to Monitor</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Username</Label>
              <Input 
                placeholder="@username"
                value={newAccount.username} 
                onChange={e => setNewAccount(a => ({ ...a, username: e.target.value }))}
                data-testid="input-account-username"
              />
            </div>
            <div>
              <Label>Display Name (optional)</Label>
              <Input 
                placeholder="Portal News Daily"
                value={newAccount.displayName} 
                onChange={e => setNewAccount(a => ({ ...a, displayName: e.target.value }))}
                data-testid="input-account-displayname"
              />
            </div>
            <div>
              <Label>Category</Label>
              <Select 
                value={newAccount.accountType} 
                onValueChange={v => setNewAccount(a => ({ ...a, accountType: v }))}
              >
                <SelectTrigger data-testid="select-account-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="portal_news">Portal News</SelectItem>
                  <SelectItem value="coaching_news">Coaching News</SelectItem>
                  <SelectItem value="insider">Insider</SelectItem>
                  <SelectItem value="beat_writer">Beat Writer</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddAccount(false)} data-testid="btn-cancel-add-account">Cancel</Button>
            <Button 
              onClick={() => addAccountMutation.mutate()} 
              disabled={!newAccount.username || addAccountMutation.isPending}
              className="bg-[#D4A843] hover:bg-[#C49933]"
              data-testid="btn-submit-add-account"
            >
              {addAccountMutation.isPending ? 'Adding...' : 'Add Account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Intel Dialog */}
      <Dialog open={!!editingIntel} onOpenChange={() => setEditingIntel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Intel Before Approving</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {editForm.movementType === 'player_transfer' ? (
              <div>
                <Label>Player Name</Label>
                <Input 
                  value={editForm.playerName} 
                  onChange={e => setEditForm(f => ({ ...f, playerName: e.target.value }))}
                />
              </div>
            ) : (
              <div>
                <Label>Coach Name</Label>
                <Input 
                  value={editForm.coachName} 
                  onChange={e => setEditForm(f => ({ ...f, coachName: e.target.value }))}
                />
              </div>
            )}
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
              <Label>Type</Label>
              <Select 
                value={editForm.movementType} 
                onValueChange={v => setEditForm(f => ({ ...f, movementType: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="transfer">Coach Transfer</SelectItem>
                  <SelectItem value="hire">Hire</SelectItem>
                  <SelectItem value="departure">Departure</SelectItem>
                  <SelectItem value="promotion">Promotion</SelectItem>
                  <SelectItem value="player_transfer">Player Transfer</SelectItem>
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
