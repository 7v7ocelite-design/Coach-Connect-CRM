import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { 
  Book, Plus, Trash2, Edit, FileText, RefreshCw, 
  Loader2, Eye, TrendingUp, Hash
} from 'lucide-react';

interface KnowledgeDocument {
  id: string;
  title: string;
  content: string;
  docType: string;
  pageCount: number;
  wordCount: number;
  keyTopics: string[];
  timesReferenced: number;
  lastReferencedAt: string | null;
  uploadedBy: string | null;
  createdAt: string;
}

export default function KnowledgeBaseAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [viewDoc, setViewDoc] = useState<KnowledgeDocument | null>(null);
  const [newDoc, setNewDoc] = useState({ title: '', content: '', type: 'research' });

  const { data: docsData, isLoading: loadingDocs } = useQuery({
    queryKey: ['knowledge-docs'],
    queryFn: async () => {
      const res = await fetch('/api/knowledge/documents', { credentials: 'include' });
      return res.json();
    },
  });

  const { data: statsData, isLoading: loadingStats } = useQuery({
    queryKey: ['knowledge-stats'],
    queryFn: async () => {
      const res = await fetch('/api/knowledge/stats', { credentials: 'include' });
      return res.json();
    },
  });

  const addMutation = useMutation({
    mutationFn: async (doc: { title: string; content: string; type: string }) => {
      const res = await fetch('/api/knowledge/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(doc),
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ title: 'Document Added', description: `Extracted ${data.keyTopics?.length || 0} topics` });
        setNewDoc({ title: '', content: '', type: 'research' });
        setIsAddOpen(false);
        queryClient.invalidateQueries({ queryKey: ['knowledge-docs'] });
        queryClient.invalidateQueries({ queryKey: ['knowledge-stats'] });
      } else {
        toast({ title: 'Error', description: data.error, variant: 'destructive' });
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/knowledge/documents/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Document Deleted' });
      queryClient.invalidateQueries({ queryKey: ['knowledge-docs'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-stats'] });
    },
  });

  const documents = docsData?.documents || [];
  const stats = statsData?.stats || { totalDocuments: 0, totalWords: 0, totalReferences: 0, topTopics: [] };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Book className="h-6 w-6" />
            Knowledge Base
          </h2>
          <p className="text-muted-foreground">
            Upload research documents for the AI to reference
          </p>
        </div>
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-document">
              <Plus className="h-4 w-4 mr-2" />
              Add Document
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add Research Document</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input
                  placeholder="e.g., Transfer Portal Research 2025"
                  value={newDoc.title}
                  onChange={(e) => setNewDoc({ ...newDoc, title: e.target.value })}
                  data-testid="input-doc-title"
                />
              </div>
              <div className="space-y-2">
                <Label>Document Type</Label>
                <Select value={newDoc.type} onValueChange={(v) => setNewDoc({ ...newDoc, type: v })}>
                  <SelectTrigger data-testid="select-doc-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="research">Research</SelectItem>
                    <SelectItem value="analysis">Analysis</SelectItem>
                    <SelectItem value="report">Report</SelectItem>
                    <SelectItem value="stats">Statistics</SelectItem>
                    <SelectItem value="guide">Guide</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Content (paste document text)</Label>
                <Textarea
                  placeholder="Paste your research document content here..."
                  value={newDoc.content}
                  onChange={(e) => setNewDoc({ ...newDoc, content: e.target.value })}
                  className="min-h-[300px] font-mono text-sm"
                  data-testid="textarea-doc-content"
                />
                <p className="text-xs text-muted-foreground">
                  {newDoc.content.split(/\s+/).filter(Boolean).length} words
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
              <Button 
                onClick={() => addMutation.mutate(newDoc)}
                disabled={!newDoc.title || !newDoc.content || addMutation.isPending}
                data-testid="button-submit-document"
              >
                {addMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Add Document
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Documents</p>
                <p className="text-2xl font-bold">{stats.totalDocuments}</p>
              </div>
              <FileText className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Words</p>
                <p className="text-2xl font-bold">{stats.totalWords.toLocaleString()}</p>
              </div>
              <Hash className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">AI References</p>
                <p className="text-2xl font-bold">{stats.totalReferences}</p>
              </div>
              <TrendingUp className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Top Topics</p>
                <p className="text-sm font-medium truncate">{stats.topTopics.slice(0, 3).join(', ') || 'None'}</p>
              </div>
              <Book className="h-8 w-8 text-amber-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Uploaded Documents ({documents.length})</CardTitle>
          <CardDescription>Research documents used by AI for smarter responses</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingDocs ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin mx-auto" />
            </div>
          ) : documents.length > 0 ? (
            <div className="space-y-3">
              {documents.map((doc: KnowledgeDocument) => (
                <div
                  key={doc.id}
                  className="p-4 border rounded-lg hover:bg-secondary/20 transition-colors"
                  data-testid={`doc-${doc.id}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <span className="font-semibold">{doc.title}</span>
                        <Badge variant="outline">{doc.docType}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {doc.pageCount} pages | {doc.wordCount?.toLocaleString()} words
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mb-2">
                        {doc.keyTopics?.slice(0, 5).map((topic, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {topic}
                          </Badge>
                        ))}
                        {(doc.keyTopics?.length || 0) > 5 && (
                          <Badge variant="secondary" className="text-xs">
                            +{doc.keyTopics.length - 5} more
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Added {new Date(doc.createdAt).toLocaleDateString()} | 
                        Referenced {doc.timesReferenced || 0} times
                        {doc.lastReferencedAt && ` | Last used ${new Date(doc.lastReferencedAt).toLocaleDateString()}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setViewDoc(doc)}
                        data-testid={`button-view-${doc.id}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50"
                        onClick={() => {
                          if (confirm('Delete this document?')) {
                            deleteMutation.mutate(doc.id);
                          }
                        }}
                        data-testid={`button-delete-${doc.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Book className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No documents uploaded yet</p>
              <p className="text-sm">Add research documents to enhance AI responses</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!viewDoc} onOpenChange={() => setViewDoc(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewDoc?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge>{viewDoc?.docType}</Badge>
              <span className="text-sm text-muted-foreground">
                {viewDoc?.wordCount?.toLocaleString()} words | {viewDoc?.pageCount} pages
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {viewDoc?.keyTopics?.map((topic, idx) => (
                <Badge key={idx} variant="secondary">{topic}</Badge>
              ))}
            </div>
            <div className="border rounded-lg p-4 bg-secondary/10 max-h-[400px] overflow-y-auto">
              <pre className="whitespace-pre-wrap text-sm font-mono">
                {viewDoc?.content}
              </pre>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewDoc(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
