import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Bot, Play, Activity, CheckCircle, AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function AIAgentDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isProcessing, setIsProcessing] = useState(false);

  const { data: logsData, isLoading: logsLoading, refetch: refetchLogs } = useQuery({
    queryKey: ['ai-agent-logs'],
    queryFn: async () => {
      const res = await fetch('/api/admin/ai-agent/logs', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch logs');
      return res.json();
    },
    refetchInterval: 30000,
  });

  const { data: intelData } = useQuery({
    queryKey: ['pending-intel'],
    queryFn: async () => {
      const res = await fetch('/api/intel/pending', { credentials: 'include' });
      if (!res.ok) return { intel: [] };
      return res.json();
    },
    refetchInterval: 30000,
  });

  const runAgent = async () => {
    setIsProcessing(true);
    try {
      const res = await fetch('/api/admin/ai-agent/process', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      
      if (data.success) {
        toast({
          title: 'AI Agent Complete',
          description: data.message,
        });
        queryClient.invalidateQueries({ queryKey: ['ai-agent-logs'] });
        queryClient.invalidateQueries({ queryKey: ['pending-intel'] });
        queryClient.invalidateQueries({ queryKey: ['news'] });
      } else {
        toast({ title: 'Error', description: data.error, variant: 'destructive' });
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to run AI Agent', variant: 'destructive' });
    }
    setIsProcessing(false);
  };

  const logs = logsData?.logs || [];
  const pendingCount = intelData?.intel?.length || 0;
  
  const todayLogs = logs.filter((l: any) => {
    const logDate = new Date(l.createdAt);
    const today = new Date();
    return logDate.toDateString() === today.toDateString();
  });

  const autoApprovedToday = todayLogs.filter((l: any) => l.autoApproved).length;
  const actionsExecuted = todayLogs.filter((l: any) => !l.actionType.includes('error')).length;
  const errors = todayLogs.filter((l: any) => l.actionType === 'error').length;

  return (
    <div className="space-y-6" data-testid="ai-agent-dashboard">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2 font-['Bebas_Neue'] tracking-wide">
            <Bot className="h-6 w-6 text-[#D4A843]" />
            AI Agent Control
          </h2>
          <p className="text-muted-foreground">
            Autonomous processing of Twitter intel with 90%+ confidence auto-approval
          </p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => refetchLogs()}
            data-testid="btn-refresh-logs"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button 
            onClick={runAgent} 
            disabled={isProcessing} 
            size="lg"
            className="bg-[#D4A843] hover:bg-[#C49933]"
            data-testid="btn-run-agent"
          >
            {isProcessing ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Play className="h-4 w-4 mr-2" />
            )}
            Run AI Agent
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Pending Intel</p>
                <p className="text-2xl font-bold">{pendingCount}</p>
              </div>
              <AlertCircle className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Auto-Approved Today</p>
                <p className="text-2xl font-bold">{autoApprovedToday}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Actions Today</p>
                <p className="text-2xl font-bold">{actionsExecuted}</p>
              </div>
              <Activity className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Confidence Threshold</p>
                <p className="text-2xl font-bold text-[#D4A843]">90%</p>
              </div>
              <Bot className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Recent Agent Actions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : logs.length === 0 ? (
            <p className="text-muted-foreground">No agent actions yet. Run the AI Agent to start processing.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {logs.slice(0, 50).map((log: any) => (
                <div key={log.id} className="flex items-center gap-3 p-2 border rounded-lg" data-testid={`agent-log-${log.id}`}>
                  <Badge variant={log.actionType.includes('error') ? 'destructive' : 'secondary'}>
                    {log.actionType}
                  </Badge>
                  <span className="text-sm flex-1 truncate">{log.description}</span>
                  {log.autoApproved && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 text-xs">
                      Auto
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
