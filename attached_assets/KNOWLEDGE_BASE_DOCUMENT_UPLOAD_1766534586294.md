# KNOWLEDGE BASE - UPLOAD YOUR RESEARCH DOCUMENTS

## PURPOSE

Allow admin to upload research documents (like your transfer portal PDF) that the AI will use to:
1. Give smarter insights to users
2. Provide context when answering questions
3. Reference statistics and trends from your research
4. Educate players about portal movement patterns

---

## HOW IT WORKS

```
┌─────────────────────────────────────────────────────────────────────┐
│ 📚 KNOWLEDGE BASE                                                   │
│                                                                     │
│ Upload research documents to enhance AI intelligence                │
│                                                                     │
│ ┌─────────────────────────────────────────────────────────────────┐ │
│ │ + ADD DOCUMENT                                                  │ │
│ │                                                                 │ │
│ │ Title: [Transfer Portal Research 2025________________]          │ │
│ │                                                                 │ │
│ │ Type: [Research ▼]  [Analysis]  [Report]  [Stats]              │ │
│ │                                                                 │ │
│ │ Content:                                                        │ │
│ │ ┌─────────────────────────────────────────────────────────────┐│ │
│ │ │ Paste document text here...                                 ││ │
│ │ │                                                             ││ │
│ │ │ The 2024-2025 cycle demonstrates the portal is no longer   ││ │
│ │ │ merely a mechanism for elite athletes...                   ││ │
│ │ │                                                             ││ │
│ │ └─────────────────────────────────────────────────────────────┘│ │
│ │                                                                 │ │
│ │ [📎 Upload PDF]  [📝 Paste Text]        [Add to Knowledge Base] │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│                                                                     │
│ ─────────────────────────────────────────────────────────────────── │
│                                                                     │
│ 📄 UPLOADED DOCUMENTS (3)                                           │
│                                                                     │
│ ┌─────────────────────────────────────────────────────────────────┐ │
│ │ 📊 Transfer Portal Research 2025                    [Research]  │ │
│ │ Added Dec 23, 2025 • 15 pages • Used in 47 AI responses         │ │
│ │ Key topics: FBS migration, FCS trends, D2 statistics            │ │
│ │ [View] [Edit] [Delete]                                          │ │
│ ├─────────────────────────────────────────────────────────────────┤ │
│ │ 📈 Coaching Change Impact Analysis                  [Analysis]  │ │
│ │ Added Dec 20, 2025 • 8 pages • Used in 23 AI responses          │ │
│ │ Key topics: OC hires, roster turnover, position needs           │ │
│ │ [View] [Edit] [Delete]                                          │ │
│ ├─────────────────────────────────────────────────────────────────┤ │
│ │ 📋 D2 Football Scholarship Guide                    [Report]    │ │
│ │ Added Dec 15, 2025 • 5 pages • Used in 89 AI responses          │ │
│ │ Key topics: scholarship limits, eligibility, academic reqs      │ │
│ │ [View] [Edit] [Delete]                                          │ │
│ └─────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
```

---

## IMPLEMENTATION

### 1. Database Table for Documents

```sql
-- Add to Supabase
CREATE TABLE knowledge_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  doc_type TEXT DEFAULT 'research', -- research, analysis, report, stats
  
  -- Metadata
  page_count INTEGER,
  word_count INTEGER,
  key_topics TEXT[], -- Array of extracted topics
  
  -- Usage tracking
  times_referenced INTEGER DEFAULT 0,
  last_referenced_at TIMESTAMP,
  
  -- Admin
  uploaded_by TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### 2. Document Processing Service

```typescript
// server/services/knowledge-base.ts

import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { knowledgeDocuments } from '@shared/schema';

const anthropic = new Anthropic();

export class KnowledgeBase {
  
  /**
   * Add a document to the knowledge base
   */
  async addDocument(doc: {
    title: string;
    content: string;
    type?: string;
    uploadedBy?: string;
  }): Promise<{ id: string; keyTopics: string[] }> {
    
    // Extract key topics using AI
    const keyTopics = await this.extractKeyTopics(doc.content);
    
    // Calculate metadata
    const wordCount = doc.content.split(/\s+/).length;
    const pageCount = Math.ceil(wordCount / 500); // Rough estimate
    
    // Save to database
    const [result] = await db.insert(knowledgeDocuments).values({
      title: doc.title,
      content: doc.content,
      docType: doc.type || 'research',
      pageCount,
      wordCount,
      keyTopics,
      uploadedBy: doc.uploadedBy,
    }).returning();
    
    console.log(`[Knowledge] Added document: ${doc.title} (${wordCount} words)`);
    
    return {
      id: result.id,
      keyTopics,
    };
  }

  /**
   * Extract key topics from document using AI
   */
  async extractKeyTopics(content: string): Promise<string[]> {
    const excerpt = content.slice(0, 3000); // First 3000 chars
    
    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 200,
        messages: [{
          role: 'user',
          content: `Extract 5-8 key topics from this college football document. Return only a JSON array of topic strings.

Document excerpt:
${excerpt}

Return format: ["topic1", "topic2", "topic3"]`
        }],
      });
      
      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      const match = text.match(/\[[\s\S]*\]/);
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch (error) {
      console.error('[Knowledge] Topic extraction error:', error);
    }
    
    return ['general'];
  }

  /**
   * Search knowledge base for relevant context
   */
  async getRelevantContext(query: string, maxTokens: number = 2000): Promise<{
    context: string;
    sources: { id: string; title: string }[];
  }> {
    // Get all documents
    const documents = await db.select().from(knowledgeDocuments);
    
    if (documents.length === 0) {
      return { context: '', sources: [] };
    }
    
    // Use AI to find most relevant documents
    const docSummaries = documents.map(d => ({
      id: d.id,
      title: d.title,
      topics: d.keyTopics?.join(', '),
      excerpt: d.content.slice(0, 200),
    }));
    
    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 100,
        messages: [{
          role: 'user',
          content: `Which of these documents are most relevant to this query: "${query}"?

Documents:
${docSummaries.map((d, i) => `${i + 1}. ${d.title} - Topics: ${d.topics}`).join('\n')}

Return JSON array of document numbers (1-indexed) that are relevant, max 3: [1, 3]`
        }],
      });
      
      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      const match = text.match(/\[[\s\S]*\]/);
      
      if (match) {
        const relevantIndices: number[] = JSON.parse(match[0]);
        const relevantDocs = relevantIndices
          .map(i => documents[i - 1])
          .filter(Boolean);
        
        // Build context from relevant docs
        let context = '';
        const sources: { id: string; title: string }[] = [];
        let currentLength = 0;
        
        for (const doc of relevantDocs) {
          const excerpt = doc.content.slice(0, 1500);
          if (currentLength + excerpt.length > maxTokens * 4) break; // Rough token estimate
          
          context += `\n\n--- From "${doc.title}" ---\n${excerpt}`;
          sources.push({ id: doc.id, title: doc.title });
          currentLength += excerpt.length;
          
          // Update reference count
          await db.update(knowledgeDocuments)
            .set({ 
              timesReferenced: (doc.timesReferenced || 0) + 1,
              lastReferencedAt: new Date(),
            })
            .where(eq(knowledgeDocuments.id, doc.id));
        }
        
        return { context, sources };
      }
    } catch (error) {
      console.error('[Knowledge] Context retrieval error:', error);
    }
    
    return { context: '', sources: [] };
  }

  /**
   * Get all documents
   */
  async listDocuments(): Promise<any[]> {
    return db.select().from(knowledgeDocuments).orderBy(desc(knowledgeDocuments.createdAt));
  }

  /**
   * Delete a document
   */
  async deleteDocument(id: string): Promise<boolean> {
    const result = await db.delete(knowledgeDocuments).where(eq(knowledgeDocuments.id, id));
    return result.rowCount > 0;
  }

  /**
   * Get document stats
   */
  async getStats(): Promise<{
    totalDocuments: number;
    totalWords: number;
    totalReferences: number;
    topTopics: string[];
  }> {
    const documents = await this.listDocuments();
    
    const totalWords = documents.reduce((sum, d) => sum + (d.wordCount || 0), 0);
    const totalReferences = documents.reduce((sum, d) => sum + (d.timesReferenced || 0), 0);
    
    // Count topic frequency
    const topicCounts: Record<string, number> = {};
    for (const doc of documents) {
      for (const topic of doc.keyTopics || []) {
        topicCounts[topic] = (topicCounts[topic] || 0) + 1;
      }
    }
    
    const topTopics = Object.entries(topicCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([topic]) => topic);
    
    return {
      totalDocuments: documents.length,
      totalWords,
      totalReferences,
      topTopics,
    };
  }
}

export const knowledgeBase = new KnowledgeBase();
```

---

### 3. Integrate Knowledge into AI Responses

```typescript
// server/services/ai-assistant.ts

import { knowledgeBase } from './knowledge-base';
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic();

export class AIAssistant {
  
  /**
   * Answer a question using knowledge base + AI
   */
  async answerQuestion(question: string, options?: {
    includeStats?: boolean;
    playerPosition?: string;
  }): Promise<{
    answer: string;
    sources: { id: string; title: string }[];
    confidence: number;
  }> {
    // Get relevant context from knowledge base
    const { context, sources } = await knowledgeBase.getRelevantContext(question);
    
    // Build prompt with context
    const systemPrompt = `You are an expert college football transfer portal advisor. 
Your goal is to help transfer portal players make informed decisions.
Be specific, actionable, and supportive.

${context ? `USE THIS RESEARCH CONTEXT TO INFORM YOUR ANSWER:\n${context}` : ''}`;

    const userPrompt = options?.playerPosition 
      ? `I'm a ${options.playerPosition} considering the transfer portal. ${question}`
      : question;

    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      });
      
      const answer = response.content[0].type === 'text' ? response.content[0].text : '';
      
      return {
        answer,
        sources,
        confidence: sources.length > 0 ? 0.9 : 0.7,
      };
    } catch (error) {
      console.error('[AIAssistant] Error:', error);
      return {
        answer: 'I apologize, but I encountered an error. Please try again.',
        sources: [],
        confidence: 0,
      };
    }
  }

  /**
   * Generate insights for a specific player profile
   */
  async generatePlayerInsights(player: {
    position: string;
    currentSchool?: string;
    targetDivision?: string;
    eligibility?: string;
  }): Promise<{
    insights: string[];
    recommendations: string[];
    warnings: string[];
    relevantStats: string[];
  }> {
    const query = `${player.position} transfer portal ${player.targetDivision || ''} opportunities`;
    const { context } = await knowledgeBase.getRelevantContext(query);
    
    const prompt = `Based on this player profile and research context, provide insights:

Player:
- Position: ${player.position}
- Current School: ${player.currentSchool || 'Unknown'}
- Target Division: ${player.targetDivision || 'Any'}
- Eligibility: ${player.eligibility || 'Unknown'}

Research Context:
${context || 'No specific research available'}

Provide JSON response:
{
  "insights": ["insight1", "insight2", "insight3"],
  "recommendations": ["rec1", "rec2"],
  "warnings": ["warning1"],
  "relevantStats": ["stat1", "stat2"]
}`;

    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }],
      });
      
      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      const match = text.match(/\{[\s\S]*\}/);
      
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch (error) {
      console.error('[AIAssistant] Insights error:', error);
    }
    
    return {
      insights: ['Unable to generate insights at this time'],
      recommendations: [],
      warnings: [],
      relevantStats: [],
    };
  }
}

export const aiAssistant = new AIAssistant();
```

---

### 4. API Routes

```typescript
// Add to server/routes.ts

import { knowledgeBase } from './services/knowledge-base';
import { aiAssistant } from './services/ai-assistant';

// Upload document to knowledge base
app.post('/api/admin/knowledge/upload', requireAdmin, async (req, res) => {
  const { title, content, type } = req.body;
  
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content required' });
  }
  
  try {
    const result = await knowledgeBase.addDocument({
      title,
      content,
      type,
      uploadedBy: req.user?.email,
    });
    
    res.json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// List all documents
app.get('/api/admin/knowledge/documents', requireAdmin, async (req, res) => {
  try {
    const documents = await knowledgeBase.listDocuments();
    res.json({ success: true, documents });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete document
app.delete('/api/admin/knowledge/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await knowledgeBase.deleteDocument(req.params.id);
    res.json({ success: deleted });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get knowledge base stats
app.get('/api/admin/knowledge/stats', requireAdmin, async (req, res) => {
  try {
    const stats = await knowledgeBase.getStats();
    res.json({ success: true, stats });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// AI-powered question answering (for users)
app.post('/api/ai/ask', requireAuth, async (req, res) => {
  const { question, position } = req.body;
  
  try {
    const result = await aiAssistant.answerQuestion(question, {
      playerPosition: position,
    });
    
    res.json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Generate player-specific insights
app.post('/api/ai/insights', requireAuth, async (req, res) => {
  const { position, currentSchool, targetDivision, eligibility } = req.body;
  
  try {
    const insights = await aiAssistant.generatePlayerInsights({
      position,
      currentSchool,
      targetDivision,
      eligibility,
    });
    
    res.json({ success: true, ...insights });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});
```

---

### 5. Frontend - Knowledge Base Manager

```tsx
// client/src/components/admin/KnowledgeBaseManager.tsx

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, Upload, Trash2, Eye, BookOpen, 
  TrendingUp, MessageSquare, Brain
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function KnowledgeBaseManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [docType, setDocType] = useState('research');

  // Fetch documents
  const { data: docsData } = useQuery({
    queryKey: ['knowledge-documents'],
    queryFn: async () => {
      const res = await fetch('/api/admin/knowledge/documents', { credentials: 'include' });
      return res.json();
    },
  });

  // Fetch stats
  const { data: statsData } = useQuery({
    queryKey: ['knowledge-stats'],
    queryFn: async () => {
      const res = await fetch('/api/admin/knowledge/stats', { credentials: 'include' });
      return res.json();
    },
  });

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/knowledge/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ title, content, type: docType }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ 
        title: 'Document Added!', 
        description: `Key topics: ${data.keyTopics?.join(', ')}` 
      });
      setTitle('');
      setContent('');
      queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-stats'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to upload document', variant: 'destructive' });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/knowledge/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-stats'] });
    },
  });

  const documents = docsData?.documents || [];
  const stats = statsData?.stats || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2" style={{ fontFamily: 'Bebas Neue' }}>
          <BookOpen className="h-6 w-6 text-blue-500" />
          KNOWLEDGE BASE
        </h2>
        <p className="text-muted-foreground">
          Upload research documents to enhance AI intelligence
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <FileText className="h-6 w-6 mx-auto text-blue-500 mb-2" />
            <p className="text-2xl font-bold">{stats.totalDocuments || 0}</p>
            <p className="text-xs text-muted-foreground">Documents</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <BookOpen className="h-6 w-6 mx-auto text-green-500 mb-2" />
            <p className="text-2xl font-bold">{(stats.totalWords || 0).toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Words</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <MessageSquare className="h-6 w-6 mx-auto text-purple-500 mb-2" />
            <p className="text-2xl font-bold">{stats.totalReferences || 0}</p>
            <p className="text-xs text-muted-foreground">AI References</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Brain className="h-6 w-6 mx-auto text-orange-500 mb-2" />
            <p className="text-2xl font-bold">{stats.topTopics?.length || 0}</p>
            <p className="text-xs text-muted-foreground">Topics Covered</p>
          </CardContent>
        </Card>
      </div>

      {/* Upload Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Add Research Document
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              placeholder="Document title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="border rounded p-2"
            >
              <option value="research">Research</option>
              <option value="analysis">Analysis</option>
              <option value="report">Report</option>
              <option value="stats">Statistics</option>
              <option value="guide">Guide</option>
            </select>
          </div>
          
          <Textarea
            placeholder="Paste your research document content here... (You can paste the full text from your transfer portal PDF)"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={10}
          />
          
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {content.split(/\s+/).filter(Boolean).length} words
            </p>
            <Button
              onClick={() => uploadMutation.mutate()}
              disabled={!title || !content || uploadMutation.isPending}
            >
              <Upload className="h-4 w-4 mr-2" />
              {uploadMutation.isPending ? 'Processing...' : 'Add to Knowledge Base'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Document List */}
      <Card>
        <CardHeader>
          <CardTitle>Uploaded Documents ({documents.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              No documents yet. Upload your first research document!
            </p>
          ) : (
            <div className="space-y-3">
              {documents.map((doc: any) => (
                <div 
                  key={doc.id} 
                  className="flex items-start justify-between p-4 border rounded-lg hover:bg-gray-50"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <FileText className="h-4 w-4 text-blue-500" />
                      <h4 className="font-semibold">{doc.title}</h4>
                      <Badge variant="outline">{doc.docType}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">
                      {doc.wordCount?.toLocaleString()} words • 
                      Referenced {doc.timesReferenced || 0} times • 
                      Added {new Date(doc.createdAt).toLocaleDateString()}
                    </p>
                    {doc.keyTopics?.length > 0 && (
                      <div className="flex gap-1 flex-wrap">
                        {doc.keyTopics.map((topic: string) => (
                          <Badge key={topic} variant="secondary" className="text-xs">
                            {topic}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm">
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => deleteMutation.mutate(doc.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top Topics */}
      {stats.topTopics?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Topics Covered
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2 flex-wrap">
              {stats.topTopics.map((topic: string) => (
                <Badge key={topic} className="bg-blue-100 text-blue-700">
                  {topic}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
```

---

## HOW YOUR RESEARCH PDF WILL BE USED

When you upload your "Transfer Portal Research" PDF content:

**Example 1: User asks "Should I transfer to D2?"**

AI will respond using YOUR research:
> "Based on our research, D2 has seen a 17% increase in portal entries this year. 
> However, the uncommitted rate is approximately 70%, meaning many players don't 
> find a new home. The data shows offensive and defensive linemen have the highest 
> success rate (20% increase in playing time), while QBs often see a 28% decrease 
> in playing time after transferring..."

**Example 2: Admin views Daily Briefing**

AI generates insights from YOUR documents:
> "Today's intelligence based on your research: FCS programs using high-volume 
> transfers (like Austin Peay with 29 D1 transfers) show mixed results. Consider 
> flagging McNeese and ETSU as programs that successfully leveraged transfers 
> for +4-6 win improvements..."

---

## SUMMARY

| Feature | What It Does |
|---------|--------------|
| **Document Upload** | Paste your research PDFs/text |
| **AI Topic Extraction** | Automatically identifies key topics |
| **Context Injection** | AI uses your research in all responses |
| **Usage Tracking** | See how often each doc is referenced |
| **Player Insights** | AI gives personalized advice based on your data |

---

## GIVE TO REPLIT AI

```
Add Knowledge Base feature to AI Research Agent:

1. Create knowledge_documents table in Supabase
2. Create KnowledgeBase service that:
   - Uploads documents
   - Extracts key topics with AI
   - Finds relevant context for queries
3. Create AIAssistant service that uses knowledge base for responses
4. Add admin UI to upload/manage documents
5. Integrate with user-facing AI features

This lets admin upload research documents (like transfer portal analysis)
that the AI will use to give smarter, research-backed responses.
```
