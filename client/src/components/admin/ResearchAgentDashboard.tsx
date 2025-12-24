import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { 
  Search, Play, Check, X, AlertCircle, User, 
  Loader2, RefreshCw, ExternalLink, TrendingUp, Briefcase, ArrowUp, ArrowDown, Minus
} from 'lucide-react';

interface ResearchResult {
  coachId: string;
  coachName: string;
  schoolName: string;
  foundTwitter: string | null;
  confidence: number;
  reasoning: string;
  status: 'found' | 'not_found' | 'uncertain' | 'error';
}

export default function ResearchAgentDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [batchSize, setBatchSize] = useState(10);
  const [autoUpdate, setAutoUpdate] = useState(false);
  const [results, setResults] = useState<ResearchResult[]>([]);

  const { data: missingData, isLoading: loadingMissing } = useQuery({
    queryKey: ['missing-twitter'],
    queryFn: async () => {
      const res = await fetch('/api/admin/research/missing-twitter?limit=100', {
        credentials: 'include',
      });
      return res.json();
    },
  });

  const runResearchMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/research/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ limit: batchSize, autoUpdate }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        setResults(data.results || []);
        toast({
          title: 'Research Complete',
          description: `Found: ${data.found}, Uncertain: ${data.uncertain}, Not Found: ${data.notFound}`,
        });
        queryClient.invalidateQueries({ queryKey: ['missing-twitter'] });
        queryClient.invalidateQueries({ queryKey: ['coaches'] });
      } else {
        toast({ title: 'Error', description: data.error, variant: 'destructive' });
      }
    },
  });

  const approveMutation = useMutation({
    mutationFn: async ({ coachId, twitter }: { coachId: string; twitter: string }) => {
      const res = await fetch(`/api/admin/research/approve/${coachId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ twitter }),
      });
      return res.json();
    },
    onSuccess: (data, variables) => {
      toast({ title: 'Twitter Updated', description: `Added @${variables.twitter}` });
      setResults(prev => prev.filter(r => r.coachId !== variables.coachId));
      queryClient.invalidateQueries({ queryKey: ['coaches'] });
      queryClient.invalidateQueries({ queryKey: ['missing-twitter'] });
    },
  });

  const missingCount = missingData?.count || 0;

  const { data: trendsData, isLoading: loadingTrends } = useQuery({
    queryKey: ['portal-trends'],
    queryFn: async () => {
      const res = await fetch('/api/research/portal-trends?days=7', { credentials: 'include' });
      return res.json();
    },
  });

  const { data: insightsData, isLoading: loadingInsights } = useQuery({
    queryKey: ['coaching-insights'],
    queryFn: async () => {
      const res = await fetch('/api/research/coaching-insights?limit=20', { credentials: 'include' });
      return res.json();
    },
  });

  const trends = trendsData?.trends;
  const insights = insightsData?.insights;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Search className="h-6 w-6" />
            AI Research Agent
          </h2>
          <p className="text-muted-foreground">
            Find contacts, analyze portal trends, and track coaching changes
          </p>
        </div>
      </div>

      <Tabs defaultValue="twitter" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="twitter" data-testid="tab-twitter">Twitter Search</TabsTrigger>
          <TabsTrigger value="trends" data-testid="tab-trends">Portal Trends</TabsTrigger>
          <TabsTrigger value="coaching" data-testid="tab-coaching">Coaching Changes</TabsTrigger>
        </TabsList>

        <TabsContent value="twitter" className="space-y-6 mt-6">

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Missing Twitter</p>
                <p className="text-2xl font-bold text-orange-600">
                  {loadingMissing ? '...' : missingCount}
                </p>
              </div>
              <User className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Found This Session</p>
                <p className="text-2xl font-bold text-green-600">
                  {results.filter(r => r.status === 'found').length}
                </p>
              </div>
              <Check className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Need Review</p>
                <p className="text-2xl font-bold text-yellow-600">
                  {results.filter(r => r.status === 'uncertain').length}
                </p>
              </div>
              <AlertCircle className="h-8 w-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Run Research Agent</CardTitle>
          <CardDescription>
            Search Twitter for coaches missing handles and verify with AI
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <Label>Batch Size</Label>
              <Input
                type="number"
                min={1}
                max={50}
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                className="w-24"
                data-testid="input-batch-size"
              />
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="auto-update"
                checked={autoUpdate}
                onCheckedChange={setAutoUpdate}
                data-testid="switch-auto-update"
              />
              <Label htmlFor="auto-update">
                Auto-update high confidence matches
              </Label>
            </div>

            <Button
              onClick={() => runResearchMutation.mutate()}
              disabled={runResearchMutation.isPending}
              size="lg"
              data-testid="button-run-research"
            >
              {runResearchMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Play className="h-4 w-4 mr-2" />
              )}
              Run Research ({batchSize} coaches)
            </Button>
          </div>

          {runResearchMutation.isPending && (
            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <p className="text-blue-700 flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Researching coaches... This may take a few minutes.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Research Results ({results.length})</span>
              <Button variant="outline" size="sm" onClick={() => setResults([])}>
                Clear Results
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {results.map((result) => (
                <div
                  key={result.coachId}
                  className={`p-3 rounded-lg border ${
                    result.status === 'found'
                      ? 'bg-green-50 border-green-200'
                      : result.status === 'uncertain'
                      ? 'bg-yellow-50 border-yellow-200'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                  data-testid={`result-${result.coachId}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{result.coachName}</span>
                        <Badge variant="outline">{result.schoolName}</Badge>
                        <Badge
                          variant={
                            result.status === 'found'
                              ? 'default'
                              : result.status === 'uncertain'
                              ? 'secondary'
                              : 'outline'
                          }
                          className={
                            result.status === 'found'
                              ? 'bg-green-600'
                              : result.status === 'uncertain'
                              ? 'bg-yellow-600'
                              : ''
                          }
                        >
                          {result.status === 'found' && `${Math.round(result.confidence * 100)}% confident`}
                          {result.status === 'uncertain' && `${Math.round(result.confidence * 100)}% uncertain`}
                          {result.status === 'not_found' && 'Not Found'}
                          {result.status === 'error' && 'Error'}
                        </Badge>
                      </div>

                      {result.foundTwitter && (
                        <div className="flex items-center gap-2 mt-1">
                          <svg className="h-4 w-4 text-blue-500" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                          </svg>
                          <a
                            href={`https://twitter.com/${result.foundTwitter}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline flex items-center gap-1"
                          >
                            @{result.foundTwitter}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}

                      <p className="text-sm text-muted-foreground mt-1">
                        {result.reasoning}
                      </p>
                    </div>

                    {result.foundTwitter && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-green-600 hover:bg-green-50"
                          onClick={() =>
                            approveMutation.mutate({
                              coachId: result.coachId,
                              twitter: result.foundTwitter!,
                            })
                          }
                          disabled={approveMutation.isPending}
                          data-testid={`button-approve-${result.coachId}`}
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() =>
                            setResults(prev =>
                              prev.filter(r => r.coachId !== result.coachId)
                            )
                          }
                          data-testid={`button-reject-${result.coachId}`}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Coaches Missing Twitter ({missingCount})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingMissing ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
            </div>
          ) : missingData?.coaches?.length > 0 ? (
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-secondary/30">
                  <tr>
                    <th className="text-left p-2">Name</th>
                    <th className="text-left p-2">School</th>
                    <th className="text-left p-2">Position</th>
                  </tr>
                </thead>
                <tbody>
                  {missingData.coaches.slice(0, 20).map((coach: any) => (
                    <tr key={coach.id} className="border-b border-border">
                      <td className="p-2">{coach.name}</td>
                      <td className="p-2">{coach.school || '-'}</td>
                      <td className="p-2">{coach.position || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {missingData.coaches.length > 20 && (
                <p className="text-center text-muted-foreground py-2 text-sm">
                  ...and {missingData.coaches.length - 20} more
                </p>
              )}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-4">
              All coaches have Twitter handles!
            </p>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="trends" className="space-y-6 mt-6">
          {loadingTrends ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin mx-auto" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-muted-foreground">Today's Entries</p>
                    <p className="text-2xl font-bold">{trends?.daily?.[0]?.entries || 0}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-muted-foreground">Today's Commitments</p>
                    <p className="text-2xl font-bold text-green-600">{trends?.daily?.[0]?.commitments || 0}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-muted-foreground">Daily Average</p>
                    <p className="text-2xl font-bold">{trends?.velocity?.average || 0}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-muted-foreground">Trend</p>
                    <div className="flex items-center gap-2">
                      {trends?.velocity?.trend === 'up' && <ArrowUp className="h-5 w-5 text-green-500" />}
                      {trends?.velocity?.trend === 'down' && <ArrowDown className="h-5 w-5 text-red-500" />}
                      {trends?.velocity?.trend === 'stable' && <Minus className="h-5 w-5 text-gray-500" />}
                      <span className="text-lg capitalize">{trends?.velocity?.trend || 'stable'}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Hot Schools
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {trends?.hotSchools?.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {trends.hotSchools.map((school: any) => (
                        <Badge key={school.name} variant="secondary" className="text-sm">
                          {school.name} ({school.count})
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">No hot schools detected yet</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>7-Day Portal Activity</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {trends?.daily?.map((day: any) => (
                      <div key={day.date} className="flex items-center justify-between p-2 bg-secondary/20 rounded">
                        <span className="font-medium">{day.date}</span>
                        <div className="flex gap-4">
                          <span className="text-sm">Entries: <strong>{day.entries}</strong></span>
                          <span className="text-sm text-green-600">Commits: <strong>{day.commitments}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="coaching" className="space-y-6 mt-6">
          {loadingInsights ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin mx-auto" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-muted-foreground">Total Changes</p>
                    <p className="text-2xl font-bold">{insights?.summary?.totalChanges || 0}</p>
                  </CardContent>
                </Card>
                <Card className="bg-red-50">
                  <CardContent className="p-4">
                    <p className="text-sm text-muted-foreground">High Impact</p>
                    <p className="text-2xl font-bold text-red-600">{insights?.summary?.highImpact || 0}</p>
                  </CardContent>
                </Card>
                <Card className="bg-green-50">
                  <CardContent className="p-4">
                    <p className="text-sm text-muted-foreground">Recent Hires</p>
                    <p className="text-2xl font-bold text-green-600">{insights?.summary?.recentHires || 0}</p>
                  </CardContent>
                </Card>
                <Card className="bg-orange-50">
                  <CardContent className="p-4">
                    <p className="text-sm text-muted-foreground">Departures</p>
                    <p className="text-2xl font-bold text-orange-600">{insights?.summary?.recentDepartures || 0}</p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5" />
                    Coaching Changes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {insights?.changes?.length > 0 ? (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {insights.changes.map((change: any, idx: number) => (
                        <div key={idx} className={`p-3 rounded-lg border ${
                          change.portalImpact === 'high' ? 'bg-red-50 border-red-200' :
                          change.portalImpact === 'medium' ? 'bg-yellow-50 border-yellow-200' :
                          'bg-gray-50 border-gray-200'
                        }`}>
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold">{change.school}</span>
                                <Badge variant={change.type === 'hire' ? 'default' : 'secondary'}>
                                  {change.type}
                                </Badge>
                                <Badge variant="outline" className={
                                  change.portalImpact === 'high' ? 'text-red-600' :
                                  change.portalImpact === 'medium' ? 'text-yellow-600' : ''
                                }>
                                  {change.portalImpact} impact
                                </Badge>
                              </div>
                              {change.title && (
                                <p className="text-sm text-muted-foreground mt-1">{change.title}</p>
                              )}
                              <p className="text-xs text-muted-foreground mt-1">
                                Source: {change.source}
                              </p>
                            </div>
                            {change.sourceUrl && (
                              <Button variant="ghost" size="sm" onClick={() => window.open(change.sourceUrl, '_blank')}>
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-muted-foreground py-4">
                      No coaching changes detected yet
                    </p>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
