import { QueueStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export class RetentionService {
    /**
     * Identifies customers in the queue who are likely to drop off.
     * Triggered periodically or on queue changes.
     */
    async checkAtRiskCustomers(restaurantId: string) {
        const queueEntries = await prisma.queue.findMany({
            where: {
                restaurantId,
                status: QueueStatus.WAITING,
            },
            include: {
                customer: true,
            },
            orderBy: { queuePosition: 'asc' },
        });

        const atRisk = [];

        for (const entry of queueEntries) {
            const waitTime = entry.estimatedWaitTime || 0;
            const patienceThreshold = (entry.customer.patienceScore || 1.0) * 30; // 30 mins baseline

            if (waitTime > patienceThreshold) {
                atRisk.push({
                    queueId: entry.id,
                    customerId: entry.customer.id,
                    fullName: entry.customer.fullName,
                    waitTime,
                    threshold: patienceThreshold,
                    riskLevel: waitTime > patienceThreshold * 1.5 ? 'HIGH' : 'MEDIUM',
                });
            }
        }

        return atRisk;
    }

    /**
     * Generates a retention offer (e.g., discount or freebie) for an at-risk customer.
     */
    async suggestRetentionAction(atRiskEntry: any) {
        // In a real scenario, this would use an LLM or a rule engine
        const actions = [
            { type: 'DISCOUNT', value: '10%', message: 'Stay with us! Here is 10% off your meal.' },
            { type: 'FREEBIE', value: 'Appetizer', message: 'Enjoy a free appetizer on the house while you wait!' },
        ];

        return atRiskEntry.riskLevel === 'HIGH' ? actions[1] : actions[0];
    }
}

export const retentionService = new RetentionService();
