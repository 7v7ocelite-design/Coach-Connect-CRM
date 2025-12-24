import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { knowledgeDocuments, type KnowledgeDocument, type InsertKnowledgeDocument } from '@shared/schema';
import { eq, desc } from 'drizzle-orm';

const anthropic = new Anthropic();

export class KnowledgeBase {
  
  async addDocument(doc: {
    title: string;
    content: string;
    type?: string;
    uploadedBy?: string;
  }): Promise<{ id: string; keyTopics: string[] }> {
    console.log(`[Knowledge] Adding document: ${doc.title}`);
    
    const keyTopics = await this.extractKeyTopics(doc.content);
    const wordCount = doc.content.split(/\s+/).length;
    const pageCount = Math.ceil(wordCount / 500);
    
    const [result] = await db.insert(knowledgeDocuments).values({
      title: doc.title,
      content: doc.content,
      docType: doc.type || 'research',
      pageCount,
      wordCount,
      keyTopics,
      uploadedBy: doc.uploadedBy,
    }).returning();
    
    console.log(`[Knowledge] Added document: ${doc.title} (${wordCount} words, ${keyTopics.length} topics)`);
    
    return {
      id: result.id,
      keyTopics,
    };
  }

  async extractKeyTopics(content: string): Promise<string[]> {
    const excerpt = content.slice(0, 4000);
    
    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 300,
        messages: [{
          role: 'user',
          content: `Extract 5-10 key topics from this college football research document. Focus on transfer portal, recruiting, coaching changes, and player movement topics. Return ONLY a JSON array of topic strings, no explanation.

Document excerpt:
${excerpt}

Return format: ["topic1", "topic2", "topic3"]`
        }],
      });
      
      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      const match = text.match(/\[[\s\S]*?\]/);
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch (error) {
      console.error('[Knowledge] Topic extraction error:', error);
    }
    
    return ['transfer portal', 'college football', 'recruiting'];
  }

  async getRelevantContext(query: string, maxChars: number = 8000): Promise<{
    context: string;
    sources: { id: string; title: string }[];
  }> {
    const documents = await db.select().from(knowledgeDocuments);
    
    if (documents.length === 0) {
      return { context: '', sources: [] };
    }
    
    const docSummaries = documents.map((d, idx) => ({
      idx: idx + 1,
      id: d.id,
      title: d.title,
      topics: d.keyTopics?.join(', ') || '',
      excerpt: d.content.slice(0, 300),
    }));
    
    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 100,
        messages: [{
          role: 'user',
          content: `Which documents are most relevant to: "${query}"?

Documents:
${docSummaries.map(d => `${d.idx}. ${d.title} - Topics: ${d.topics}`).join('\n')}

Return JSON array of document numbers (1-indexed) that are relevant, max 3: [1, 2]`
        }],
      });
      
      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      const match = text.match(/\[[\s\S]*?\]/);
      
      if (match) {
        const relevantIndices: number[] = JSON.parse(match[0]);
        const relevantDocs = relevantIndices
          .map(i => documents[i - 1])
          .filter(Boolean);
        
        let context = '';
        const sources: { id: string; title: string }[] = [];
        let currentLength = 0;
        
        for (const doc of relevantDocs) {
          const excerpt = doc.content.slice(0, 3000);
          if (currentLength + excerpt.length > maxChars) break;
          
          context += `\n\n--- From "${doc.title}" ---\n${excerpt}`;
          sources.push({ id: doc.id, title: doc.title });
          currentLength += excerpt.length;
          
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
    
    if (documents.length > 0) {
      const doc = documents[0];
      return {
        context: `\n\n--- From "${doc.title}" ---\n${doc.content.slice(0, 3000)}`,
        sources: [{ id: doc.id, title: doc.title }],
      };
    }
    
    return { context: '', sources: [] };
  }

  async listDocuments(): Promise<KnowledgeDocument[]> {
    return db.select().from(knowledgeDocuments).orderBy(desc(knowledgeDocuments.createdAt));
  }

  async getDocument(id: string): Promise<KnowledgeDocument | null> {
    const [doc] = await db.select().from(knowledgeDocuments).where(eq(knowledgeDocuments.id, id));
    return doc || null;
  }

  async updateDocument(id: string, updates: { title?: string; content?: string; docType?: string }): Promise<KnowledgeDocument | null> {
    let keyTopics: string[] | undefined;
    
    if (updates.content) {
      keyTopics = await this.extractKeyTopics(updates.content);
    }
    
    const updateData: any = {
      ...updates,
      updatedAt: new Date(),
    };
    
    if (keyTopics) {
      updateData.keyTopics = keyTopics;
      updateData.wordCount = updates.content!.split(/\s+/).length;
      updateData.pageCount = Math.ceil(updateData.wordCount / 500);
    }
    
    const [doc] = await db.update(knowledgeDocuments)
      .set(updateData)
      .where(eq(knowledgeDocuments.id, id))
      .returning();
    
    return doc || null;
  }

  async deleteDocument(id: string): Promise<boolean> {
    const result = await db.delete(knowledgeDocuments).where(eq(knowledgeDocuments.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async getStats(): Promise<{
    totalDocuments: number;
    totalWords: number;
    totalReferences: number;
    topTopics: string[];
  }> {
    const documents = await this.listDocuments();
    
    const totalWords = documents.reduce((sum, d) => sum + (d.wordCount || 0), 0);
    const totalReferences = documents.reduce((sum, d) => sum + (d.timesReferenced || 0), 0);
    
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
