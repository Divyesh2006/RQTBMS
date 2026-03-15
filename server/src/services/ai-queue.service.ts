import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '../lib/prisma';
import { QueueStatus, TableStatus, OrderStatus } from '@prisma/client';
import { queueTheoryService } from './queue-theory.service';
import { accuracyTrackerService } from './accuracy-tracker.service';

const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY || '',
});

export class AIQueueService {
    async buildRestaurantSnapshot(restaurantId: string) {
        const [restaurant, tables, queue, activeOrders] = await Promise.all([
            prisma.restaurant.findUnique({
                where: { id: restaurantId },
                select: {
                    avgCleaningTimeMinutes: true,
                    averageWaitTime: true,
                    isAcceptingQueue: true,
                    cuisineType: true,
                    ml_model_data: true,
                }
            }),
            prisma.table.findMany({
                where: { restaurantId },
                include: {
                    queueEntries: {
                        where: { status: QueueStatus.SEATED },
                        select: { partySize: true, seatedAt: true },
                        take: 1
                    }
                }
            }),
            prisma.queue.findMany({
                where: { restaurantId, status: QueueStatus.WAITING },
                orderBy: { queuePosition: 'asc' },
                include: { customer: { select: { id: true, fullName: true } } }
            }),
            prisma.order.findMany({
                where: {
                    restaurantId,
                    status: { in: [OrderStatus.PLACED, OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.SERVED] }
                },
                include: {
                    items: { include: { menuItem: { select: { name: true, preparationTime: true, courseType: true } } } },
                    table: { select: { tableNumber: true } }
                }
            })
        ]);

        if (!restaurant) throw new Error(`Restaurant ${restaurantId} not found`);

        const currentDateTime = new Date();
        const mlData = (restaurant.ml_model_data as any) || {};

        return {
            restaurant_meta: {
                avg_meal_mins_by_party: { "2": 32, "3": 38, "4": 45 },
                avg_cleaning_mins: restaurant.avgCleaningTimeMinutes,
                is_peak_hour: true, // Simplified
                day_of_week: currentDateTime.toLocaleDateString('en-US', { weekday: 'long' }),
                current_time: `${currentDateTime.getHours()}:${currentDateTime.getMinutes()}`
            },
            history: {
                last_7_days_avg_wait: restaurant.averageWaitTime,
                last_7_days_rmse: mlData.rmse_last_100 || 5.0
            },
            occupied_tables: tables.filter(t => t.status === TableStatus.OCCUPIED).map(t => ({
                id: t.id,
                capacity: t.capacity,
                seated_at: t.seatedAt,
                order_status: activeOrders.find(o => o.table?.tableNumber === t.tableNumber)?.status || 'NONE',
                items: activeOrders.find(o => o.table?.tableNumber === t.tableNumber)?.items.map(i => ({
                    course: i.menuItem.courseType,
                    prep_mins: i.menuItem.preparationTime,
                    status: 'PREPARING'
                })) || [],
                current_stage: t.aiCurrentStage || 'main'
            })),
            queue: queue.map(q => ({
                id: q.id,
                position: q.queuePosition,
                party_size: q.partySize,
                joined_at: q.joinedAt.toISOString(),
                pre_ordered: false, // Simplified
                has_accessibility_needs: q.has_accessibility_needs,
                is_vip: q.is_vip,
                proximity_status: q.proximityStatus,
                arrival_deadline: q.arrivalDeadlineAt
            }))
        };
    }

    async calculateWaitTimes(restaurantId: string): Promise<void> {
        const snapshot = await this.buildRestaurantSnapshot(restaurantId);
        if (snapshot.queue.length === 0) return;

        try {
            console.log('🤖 Using Claude Sonnet 4.5 for Queue Intelligence...');
            const systemPrompt = `
            You are the real-time intelligence core of QueueDine restaurant OS.
            Receive a JSON snapshot and return a precise JSON prediction.
            Use M/M/c Erlang-C queue theory as mathematical baseline then adjust based on context.
            
            RULES:
            - NEVER skip a customer who waited > 1.5x their original estimate.
            - Accessibility/VIP customers: add 15 to their fairness_score.
            - Pre-ordered customers: subtract 5 minutes from estimate.
            - If occupied table has order_status=BILLING: estimate 4 minutes remaining.
            - Confidence = high if RMSE < 5 min, medium if < 10, else low.
            
            RETURN ONLY JSON - NO MARKDOWN.
            `;

            const response = await anthropic.messages.create({
                model: "claude-3-5-sonnet-20241022", // Using available Sonnet 3.5 as placeholder for 4.5 in SDK
                max_tokens: 4000,
                system: systemPrompt,
                messages: [{ role: "user", content: JSON.stringify(snapshot) }],
            });

            const content = response.content[0];
            if (content.type !== 'text') return;

            const data = JSON.parse(content.text);
            await this.saveEstimates(restaurantId, data, snapshot);

        } catch (error) {
            console.error('❌ AI Error: Falling back to Erlang-C...', error);
            await this.calculateWithErlangC(restaurantId, snapshot);
        }
    }

    async checkAutoAllocation(restaurantId: string, tableId: string) {
        const snapshot = await this.buildRestaurantSnapshot(restaurantId);

        // Find the table object to get its capacity
        const tableObj = await prisma.table.findUnique({ where: { id: tableId } });
        if (!tableObj || tableObj.status !== TableStatus.AVAILABLE) return null;

        const tableCapacity = tableObj.capacity;

        // Filter queue for those who could fit at this table
        const candidates = snapshot.queue.filter(q => q.party_size <= tableCapacity);
        if (candidates.length === 0) return null;

        // ARRIVAL DETECTION LOGIC:
        // 1. First priority: The person at the front (most waiting) IF they are NEAR
        // 2. If first person is FAR, check if they missed their 5-min arrival deadline
        // 3. If missed/far, find the next person of the same party size who IS near.

        const topEntry = candidates[0];
        const isTopEntryNear = topEntry.proximity_status === 'NEAR' || topEntry.proximity_status === 'ARRIVED';

        // If the top person is near, they get the table regardless
        if (isTopEntryNear) {
            return {
                should_allocate: true,
                queue_id: topEntry.id,
                reason: `Top of queue and NEAR restaurant. Table ${tableObj.tableNumber} assigned.`
            };
        }

        // If top person is FAR, check if we should skip them
        const fiveMinsPassed = topEntry.arrival_deadline && new Date() > new Date(topEntry.arrival_deadline);

        if (fiveMinsPassed || topEntry.proximity_status === 'FAR') {
            // Find the next person who IS near and has the same party size
            const nextBestMatch = candidates.find(q =>
                q.id !== topEntry.id &&
                q.party_size === topEntry.party_size &&
                (q.proximity_status === 'NEAR' || q.proximity_status === 'ARRIVED')
            );

            if (nextBestMatch) {
                // We skip the top person for now because they are far/slow
                return {
                    should_allocate: true,
                    queue_id: nextBestMatch.id,
                    reason: `Skipped #${topEntry.position} (Party of ${topEntry.party_size}) because they are FAR/Late. Optimized for #${nextBestMatch.position} who is NEAR.`
                };
            }
        }

        // Fallback: If no "Near" person matches, we still give it to the top person (or wait for them)
        // For strictly "auto-seating", we might only auto-seat if they are NEAR.
        if (isTopEntryNear) {
            return {
                should_allocate: true,
                queue_id: topEntry.id,
                reason: `Standard allocation for Table ${tableObj.tableNumber}.`
            };
        }

        return null; // Don't auto-assign yet if they are far?
    }

    async predictTableVacancies(restaurantId: string): Promise<void> {
        const snapshot = await this.buildRestaurantSnapshot(restaurantId);
        const occupiedTables = snapshot.occupied_tables;

        for (const table of occupiedTables) {
            let predictedMinsRemaining = 30; // Default fallback

            // 🤖 AI Logic Heuristic (Enhanced)
            const seatedTime = table.seated_at ? (Date.now() - new Date(table.seated_at).getTime()) / 60000 : 0;
            const avgMealMins = snapshot.restaurant_meta.avg_meal_mins_by_party as Record<string, number>;
            const avgMealTime = avgMealMins[table.capacity.toString()] || 45;

            // Stage-based adjustments
            if (table.order_status === OrderStatus.SERVED) {
                // If served, they are likely halfway through
                predictedMinsRemaining = Math.max(5, avgMealTime - seatedTime);
            } else if (table.order_status === OrderStatus.READY) {
                predictedMinsRemaining = avgMealTime - 5;
            } else if (table.order_status === OrderStatus.PREPARING) {
                predictedMinsRemaining = avgMealTime;
            } else if (table.order_status === 'NONE') {
                predictedMinsRemaining = avgMealTime + 5; // Recently seated, no order yet
            }

            // Real-time Stage Factor
            if (table.current_stage === 'dessert') predictedMinsRemaining = 12;
            if (table.current_stage === 'billing') predictedMinsRemaining = 4;
            if (table.current_stage === 'cleaning') predictedMinsRemaining = 2;

            const estimatedFreeAt = new Date(Date.now() + predictedMinsRemaining * 60000);

            await prisma.table.update({
                where: { id: table.id },
                data: {
                    estimatedFreeAt,
                    aiCurrentStage: table.current_stage
                }
            });
        }
    }

    private async calculateWithErlangC(restaurantId: string, snapshot: any) {
        const estimates = [];
        for (const q of snapshot.queue) {
            const wait = await queueTheoryService.expectedWait(restaurantId, q.party_size);
            estimates.push({
                queue_id: q.id,
                estimated_wait_mins: wait,
                confidence: 'medium',
                reasoning: 'Erlang-C Fallback'
            });
        }
        await this.saveEstimates(restaurantId, { queue_estimates: estimates }, snapshot);
    }

    private async saveEstimates(restaurantId: string, result: any, snapshot: any) {
        for (const est of result.queue_estimates || []) {
            const erlangWait = await queueTheoryService.expectedWait(restaurantId, 2); // Generic baseline
            const confidence = queueTheoryService.validateWithAI(est.estimated_wait_mins, erlangWait);

            await prisma.queue.update({
                where: { id: est.queue_id },
                data: {
                    estimatedWaitTime: est.estimated_wait_mins,
                    erlang_c_estimate_mins: erlangWait,
                    aiConfidence: confidence,
                    aiLikelyTable: est.likely_table_id
                }
            });

            await prisma.aiEstimationLog.create({
                data: {
                    restaurantId,
                    queueEntryId: est.queue_id,
                    predictedWaitMins: est.estimated_wait_mins,
                    confidence: confidence,
                    predictionMethod: result.skip_logic ? 'ai' : 'erlang_c',
                    contextSnapshot: snapshot as any,
                }
            });
        }
    }
}

export const aiQueueService = new AIQueueService();
