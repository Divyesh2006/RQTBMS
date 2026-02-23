import cron from 'node-cron';
import { Server } from 'socket.io';
import { prisma } from '../lib/prisma';
import { aiQueueService } from '../services/ai-queue.service';
import { staffingPredictorService } from '../services/ai/staffing-predictor.service';
import { retentionService } from '../services/ai/retention.service';

export const startQueueAIWorker = (io: Server) => {
    console.log('🤖 Queue Intelligence Worker started...');

    // Schedule task to run every 60 seconds
    cron.schedule('*/60 * * * * *', async () => {
        try {
            // Find all active restaurants to update their table predictions
            const allRestaurants = await prisma.restaurant.findMany({
                where: { isActive: true },
                select: { id: true }
            });

            if (allRestaurants.length === 0) return;

            console.log(`🧠 AI Worker: Recalculating wait times and vacancies for ${allRestaurants.length} restaurants...`);

            for (const res of allRestaurants) {
                const restaurantId = res.id;

                // 1. Update Table Vacancy Predictions (Always relevant)
                await aiQueueService.predictTableVacancies(restaurantId);

                // 2. Update Queue Wait Times (Only if there's a queue)
                const queueCount = await prisma.queue.count({
                    where: { restaurantId, status: 'WAITING' }
                });

                if (queueCount > 0) {
                    await aiQueueService.calculateWaitTimes(restaurantId);
                }

                // 3. Notify clients
                io.to(`queue:${restaurantId}`).emit('estimated-times-updated', {
                    restaurantId,
                    updatedAt: new Date().toISOString()
                });

                io.to(`restaurant:${restaurantId}`).emit('table:status-changed', {
                    restaurantId
                });
            }

        } catch (error) {
            console.error('❌ AI Worker Error:', error);
        }
    });

    // Feature 5: Staffing Predictions (Every day at 2 AM)
    cron.schedule('0 2 * * *', async () => {
        try {
            console.log('🤖 AI Worker: Running daily staffing predictions...');
            const restaurants = await prisma.restaurant.findMany({ where: { isActive: true } });
            for (const res of restaurants) {
                await staffingPredictorService.getStaffingRecommendations(res.id);
            }
        } catch (error) {
            console.error('❌ AI Worker Staffing Error:', error);
        }
    });

    // Feature 1: Retention Audit (Every 5 minutes)
    cron.schedule('*/5 * * * *', async () => {
        try {
            console.log('🤖 AI Worker: Auditing queue retention risks...');
            const restaurants = await prisma.restaurant.findMany({ where: { isOpen: true } });
            for (const res of restaurants) {
                const atRisk = await retentionService.checkAtRiskCustomers(res.id);
                if (atRisk.length > 0) {
                    // Notify restaurant dashboard via socket
                    io.to(`restaurant:${res.id}`).emit('at-risk-customers', {
                        count: atRisk.length,
                        customers: atRisk
                    });
                }
            }
        } catch (error) {
            console.error('❌ AI Worker Retention Error:', error);
        }
    });
};
