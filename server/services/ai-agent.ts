import { db } from '../db';
import { 
  coaches, coachMovements, intelExtractions, 
  savedCoaches, userNotifications, coachingNews, aiAgentLogs 
} from '@shared/schema';
import { eq, and, like } from 'drizzle-orm';

const AUTO_APPROVE_THRESHOLD = 0.90;

interface AgentDecision {
  shouldAutoApprove: boolean;
  actions: AgentAction[];
  reasoning: string;
}

interface AgentAction {
  type: 'update_coach' | 'create_movement' | 'create_news' | 'notify_users' | 'flag_review';
  data: any;
}

export class AIAgent {
  
  async processIntelExtraction(intelId: string): Promise<AgentDecision> {
    const [intel] = await db.select().from(intelExtractions).where(eq(intelExtractions.id, intelId));
    
    if (!intel) {
      throw new Error('Intel extraction not found');
    }
    
    const decision: AgentDecision = {
      shouldAutoApprove: false,
      actions: [],
      reasoning: ''
    };
    
    if (intel.extractionType === 'not_relevant' || intel.status !== 'pending') {
      return decision;
    }
    
    const confidence = parseFloat(intel.confidenceScore?.toString() || '0');
    
    if (confidence >= AUTO_APPROVE_THRESHOLD) {
      decision.shouldAutoApprove = true;
      decision.reasoning = `High confidence (${(confidence * 100).toFixed(0)}%) - auto-processing`;
      
      switch (intel.extractionType) {
        case 'coach_move':
        case 'transfer':
          await this.handleCoachMove(intel, decision);
          break;
        case 'hire':
          await this.handleHire(intel, decision);
          break;
        case 'departure':
          await this.handleDeparture(intel, decision);
          break;
        case 'promotion':
          await this.handlePromotion(intel, decision);
          break;
      }
    } else {
      decision.shouldAutoApprove = false;
      decision.reasoning = `Confidence (${(confidence * 100).toFixed(0)}%) below threshold - flagged for review`;
      decision.actions.push({
        type: 'flag_review',
        data: { intelId, confidence }
      });
    }
    
    await this.logAction('process_intel', decision.reasoning, {
      intelId,
      confidence,
      autoApproved: decision.shouldAutoApprove,
      actionsCount: decision.actions.length
    });
    
    return decision;
  }
  
  private async handleCoachMove(intel: any, decision: AgentDecision) {
    const coachName = intel.coachName;
    const fromSchool = intel.fromSchool;
    const toSchool = intel.toSchool;
    const position = intel.position;
    
    const coach = await this.findCoach(coachName, fromSchool);
    
    if (coach) {
      decision.actions.push({
        type: 'update_coach',
        data: {
          coachId: coach.id,
          updates: {
            schoolName: toSchool,
            positionTitle: position || coach.positionTitle,
          }
        }
      });
      
      decision.actions.push({
        type: 'create_movement',
        data: {
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          fromSchool: coach.schoolName,
          toSchool,
          fromPosition: coach.positionTitle,
          toPosition: position || coach.positionTitle,
          movementType: 'transfer',
          source: 'twitter_intel',
          sourceIntelId: intel.id
        }
      });
      
      decision.actions.push({
        type: 'create_news',
        data: {
          headline: `${coachName} leaves ${fromSchool} for ${toSchool}`,
          summary: `${coachName} has accepted a position at ${toSchool} as ${position || 'coach'}.`,
          newsType: 'transfer',
          relatedCoachId: coach.id,
          fromSchool,
          toSchool,
          position,
          sourceIntelId: intel.id
        }
      });
      
      decision.actions.push({
        type: 'notify_users',
        data: {
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          message: `${coachName} has moved from ${fromSchool} to ${toSchool}`
        }
      });
    } else {
      decision.actions.push({
        type: 'create_news',
        data: {
          headline: `${coachName} reportedly moving to ${toSchool}`,
          summary: `Reports indicate ${coachName} is leaving ${fromSchool || 'their current position'} for ${toSchool}.`,
          newsType: 'transfer',
          fromSchool,
          toSchool,
          position,
          sourceIntelId: intel.id,
          isVerified: false
        }
      });
    }
  }
  
  private async handleHire(intel: any, decision: AgentDecision) {
    const coachName = intel.coachName;
    const toSchool = intel.toSchool;
    const position = intel.position;
    
    const coach = await this.findCoach(coachName);
    
    if (coach) {
      decision.actions.push({
        type: 'update_coach',
        data: {
          coachId: coach.id,
          updates: {
            schoolName: toSchool,
            positionTitle: position || coach.positionTitle,
          }
        }
      });
      
      decision.actions.push({
        type: 'create_movement',
        data: {
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          fromSchool: coach.schoolName,
          toSchool,
          fromPosition: coach.positionTitle,
          toPosition: position,
          movementType: 'hire',
          source: 'twitter_intel',
          sourceIntelId: intel.id
        }
      });
    }
    
    decision.actions.push({
      type: 'create_news',
      data: {
        headline: `${toSchool} hires ${coachName} as ${position || 'coach'}`,
        summary: `${toSchool} has announced the hiring of ${coachName}.`,
        newsType: 'hire',
        relatedCoachId: coach?.id,
        toSchool,
        position,
        sourceIntelId: intel.id
      }
    });
    
    if (coach) {
      decision.actions.push({
        type: 'notify_users',
        data: {
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          message: `${coachName} hired by ${toSchool} as ${position}`
        }
      });
    }
  }
  
  private async handleDeparture(intel: any, decision: AgentDecision) {
    const coachName = intel.coachName;
    const fromSchool = intel.fromSchool;
    
    const coach = await this.findCoach(coachName, fromSchool);
    
    if (coach) {
      decision.actions.push({
        type: 'update_coach',
        data: {
          coachId: coach.id,
          updates: {
            schoolName: 'Unknown - Departed',
            positionTitle: `Former ${coach.positionTitle}`,
          }
        }
      });
      
      decision.actions.push({
        type: 'create_movement',
        data: {
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          fromSchool: coach.schoolName,
          toSchool: null,
          fromPosition: coach.positionTitle,
          toPosition: null,
          movementType: 'departure',
          source: 'twitter_intel',
          sourceIntelId: intel.id
        }
      });
      
      decision.actions.push({
        type: 'notify_users',
        data: {
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          message: `${coachName} has left ${fromSchool}`
        }
      });
    }
    
    decision.actions.push({
      type: 'create_news',
      data: {
        headline: `${coachName} departs ${fromSchool}`,
        summary: `${coachName} is no longer with ${fromSchool}.`,
        newsType: 'departure',
        relatedCoachId: coach?.id,
        fromSchool,
        sourceIntelId: intel.id
      }
    });
  }
  
  private async handlePromotion(intel: any, decision: AgentDecision) {
    const coachName = intel.coachName;
    const school = intel.toSchool || intel.fromSchool;
    const newPosition = intel.position;
    
    const coach = await this.findCoach(coachName, school);
    
    if (coach) {
      decision.actions.push({
        type: 'update_coach',
        data: {
          coachId: coach.id,
          updates: {
            positionTitle: newPosition || coach.positionTitle,
          }
        }
      });
      
      decision.actions.push({
        type: 'create_movement',
        data: {
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          fromSchool: school,
          toSchool: school,
          fromPosition: coach.positionTitle,
          toPosition: newPosition,
          movementType: 'promotion',
          source: 'twitter_intel',
          sourceIntelId: intel.id
        }
      });
      
      decision.actions.push({
        type: 'notify_users',
        data: {
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          message: `${coachName} promoted to ${newPosition} at ${school}`
        }
      });
    }
    
    decision.actions.push({
      type: 'create_news',
      data: {
        headline: `${school} promotes ${coachName} to ${newPosition}`,
        summary: `${coachName} has been promoted to ${newPosition} at ${school}.`,
        newsType: 'promotion',
        relatedCoachId: coach?.id,
        relatedSchool: school,
        position: newPosition,
        sourceIntelId: intel.id
      }
    });
  }
  
  async executeActions(decision: AgentDecision, intelId: string): Promise<void> {
    for (const action of decision.actions) {
      try {
        switch (action.type) {
          case 'update_coach':
            await this.executeUpdateCoach(action.data);
            break;
          case 'create_movement':
            await this.executeCreateMovement(action.data);
            break;
          case 'create_news':
            await this.executeCreateNews(action.data);
            break;
          case 'notify_users':
            await this.executeNotifyUsers(action.data);
            break;
        }
        
        await this.logAction(action.type, `Executed: ${action.type}`, action.data);
      } catch (error: any) {
        console.error(`Error executing action ${action.type}:`, error);
        await this.logAction('error', `Failed: ${action.type} - ${error.message}`, action.data);
      }
    }
    
    if (decision.shouldAutoApprove) {
      await db.update(intelExtractions)
        .set({ 
          status: 'approved',
          reviewedBy: 'AI_AGENT',
          reviewedAt: new Date()
        })
        .where(eq(intelExtractions.id, intelId));
    }
  }
  
  private async findCoach(name: string, school?: string): Promise<any> {
    if (!name) return null;
    
    const nameParts = name.trim().split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    
    if (school) {
      const [coach] = await db.select().from(coaches).where(
        and(
          like(coaches.firstName, `${firstName}%`),
          like(coaches.lastName, `%${lastName}%`),
          like(coaches.schoolName, `%${school}%`)
        )
      ).limit(1);
      if (coach) return coach;
    }
    
    const [coach] = await db.select().from(coaches).where(
      and(
        like(coaches.firstName, `${firstName}%`),
        like(coaches.lastName, `%${lastName}%`)
      )
    ).limit(1);
    
    return coach || null;
  }
  
  private async executeUpdateCoach(data: any) {
    await db.update(coaches)
      .set({ ...data.updates, updatedAt: new Date() })
      .where(eq(coaches.id, data.coachId));
    console.log(`[AI AGENT] Updated coach ${data.coachId}`);
  }
  
  private async executeCreateMovement(data: any) {
    await db.insert(coachMovements).values({
      ...data,
      createdAt: new Date()
    });
    console.log(`[AI AGENT] Created movement for ${data.coachName}`);
  }
  
  private async executeCreateNews(data: any) {
    await db.insert(coachingNews).values({
      headline: data.headline,
      summary: data.summary,
      newsType: data.newsType,
      relatedCoachId: data.relatedCoachId,
      relatedSchool: data.relatedSchool || data.toSchool || data.fromSchool,
      fromSchool: data.fromSchool,
      toSchool: data.toSchool,
      position: data.position,
      sourceTweetId: data.sourceIntelId,
      isVerified: data.isVerified !== false,
      isPublished: true,
      publishedAt: new Date(),
      createdAt: new Date()
    });
    console.log(`[AI AGENT] Created news: ${data.headline}`);
  }
  
  private async executeNotifyUsers(data: any) {
    const savedByUsers = await db.select()
      .from(savedCoaches)
      .where(eq(savedCoaches.coachId, data.coachId));
    
    for (const saved of savedByUsers) {
      await db.insert(userNotifications).values({
        userId: saved.userId,
        type: 'coach_movement',
        title: 'Coach Update',
        message: data.message,
        relatedCoachId: data.coachId,
        isRead: false,
        createdAt: new Date()
      });
    }
    console.log(`[AI AGENT] Notified ${savedByUsers.length} users about ${data.coachName}`);
  }
  
  private async logAction(actionType: string, description: string, details: any) {
    await db.insert(aiAgentLogs).values({
      actionType,
      description,
      details,
      autoApproved: actionType !== 'flag_review' && actionType !== 'error',
      createdAt: new Date()
    });
  }
  
  async processAllPendingIntel(): Promise<{ processed: number; autoApproved: number }> {
    const pendingIntel = await db.select()
      .from(intelExtractions)
      .where(eq(intelExtractions.status, 'pending'))
      .limit(50);
    
    let processed = 0;
    let autoApproved = 0;
    
    console.log(`[AI AGENT] Processing ${pendingIntel.length} pending intel items...`);
    
    for (const intel of pendingIntel) {
      try {
        const decision = await this.processIntelExtraction(intel.id);
        processed++;
        
        if (decision.shouldAutoApprove) {
          await this.executeActions(decision, intel.id);
          autoApproved++;
        }
      } catch (error) {
        console.error(`[AI AGENT] Error processing intel ${intel.id}:`, error);
      }
    }
    
    console.log(`[AI AGENT] Complete: ${processed} processed, ${autoApproved} auto-approved`);
    
    return { processed, autoApproved };
  }
}

export const aiAgent = new AIAgent();
