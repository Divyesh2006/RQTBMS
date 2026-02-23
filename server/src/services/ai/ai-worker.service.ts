import cron from 'node-cron';
import { staffingPredictorService } from './staffing-predictor.service';
import { retentionService } from './retention.service';
import { prisma } from '../../lib/prisma';

export class AIWorkerService {
    /**
     * Initializes periodic AI tasks.
     */
    init() {
        // 1. Staffing Predictions: Every day at 2 AM
        cron.schedule('0 2 * * *', async () => {
            console.log('🤖 AI Worker: Running daily staffing predictions...');
            const restaurants = await prisma.restaurant.findMany({ where: { isActive: true } });
            for (const res of restaurants) {
                await staffingPredictorService.getStaffingRecommendations(res.id).catch(console.error);
            }
        });

        // 2. Retention Audit: Every 5 minutes
        cron.schedule('*/5 * * * *', async () => {
            console.log('🤖 AI Worker: Auditing queue retention risks...');
            const restaurants = await prisma.restaurant.findMany({ where: { isOpen: true } });
            for (const res of restaurants) {
                const atRisk = await retentionService.checkAtRiskCustomers(res.id);
                if (atRisk.length > 0) {
                    console.log(`🤖 AI Worker: Found ${atRisk.length} at-risk customers in ${res.name}.`);
                    // Here you would trigger real-time notifications via WebSockets
                }
            }
        });

        console.log('🚀 AI Worker Service Initialized');
    }
}

export const aiWorkerService = new AIWorkerService();
