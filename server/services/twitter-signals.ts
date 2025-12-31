import { db } from '../db';
import { coachTwitterActivity } from '@shared/schema';
import { eq, gte, ilike, and, desc, sql } from 'drizzle-orm';

export class TwitterSignalService {
  
  async getSchoolSignals(school: string, days: number = 7) {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    const data = await db
      .select()
      .from(coachTwitterActivity)
      .where(
        and(
          ilike(coachTwitterActivity.school, `%${school}%`),
          eq(coachTwitterActivity.isRecruitingSignal, true),
          gte(coachTwitterActivity.activityDate, cutoffDate)
        )
      )
      .orderBy(desc(coachTwitterActivity.activityDate));
    
    return data;
  }
  
  async getPlayerSignals(playerHandle: string) {
    const data = await db
      .select()
      .from(coachTwitterActivity)
      .where(
        and(
          ilike(coachTwitterActivity.targetHandle, `%${playerHandle}%`),
          eq(coachTwitterActivity.isRecruitingSignal, true)
        )
      )
      .orderBy(desc(coachTwitterActivity.activityDate));
    
    return data;
  }
  
  async getHighValueSignals(minStrength: number = 7, days: number = 7) {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    const data = await db
      .select()
      .from(coachTwitterActivity)
      .where(
        and(
          eq(coachTwitterActivity.isRecruitingSignal, true),
          gte(coachTwitterActivity.signalStrength, minStrength),
          gte(coachTwitterActivity.activityDate, cutoffDate)
        )
      )
      .orderBy(desc(coachTwitterActivity.signalStrength));
    
    return data;
  }
  
  async calculateSignalBoost(school: string, position: string): Promise<number> {
    let boost = 0;
    const cutoffDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    
    const signals = await db
      .select({
        signalStrength: coachTwitterActivity.signalStrength,
        metadata: coachTwitterActivity.metadata
      })
      .from(coachTwitterActivity)
      .where(
        and(
          ilike(coachTwitterActivity.school, `%${school}%`),
          eq(coachTwitterActivity.isRecruitingSignal, true),
          gte(coachTwitterActivity.activityDate, cutoffDate)
        )
      );
    
    if (!signals || signals.length === 0) return 0;
    
    for (const signal of signals) {
      const metadata = signal.metadata as any;
      const positionMentioned = metadata?.position_mentioned;
      const strength = signal.signalStrength || 0;
      
      if (positionMentioned === position) {
        boost += Math.min(strength * 3, 25);
      } else if (!positionMentioned) {
        boost += Math.min(strength, 10);
      }
    }
    
    return Math.min(boost, 25);
  }
}

export const twitterSignalService = new TwitterSignalService();
