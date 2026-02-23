import { prisma } from '../lib/prisma';

export class AccuracyTrackerService {
    async trackSeatedEvent(queueId: string) {
        const queueEntry = await prisma.queue.findUnique({
            where: { id: queueId },
            include: { aiEstimationLogs: { orderBy: { createdAt: 'desc' }, take: 1 } }
        });

        if (!queueEntry || !queueEntry.seatedAt || !queueEntry.joinedAt || queueEntry.aiEstimationLogs.length === 0) return;

        const actualWaitMins = Math.floor((queueEntry.seatedAt.getTime() - queueEntry.joinedAt.getTime()) / 60000);
        const log = queueEntry.aiEstimationLogs[0];

        if (!log.predictedWaitMins) return;

        const errorMins = actualWaitMins - log.predictedWaitMins;
        const accuracyPct = Math.max(0, 100 - (Math.abs(errorMins) / Math.max(1, actualWaitMins)) * 100);

        await prisma.aiEstimationLog.update({
            where: { id: log.id },
            data: {
                actualWaitMins,
                errorMinutes: errorMins,
                accuracyPercent: accuracyPct
            }
        });

        // Update restaurant RMSE (Rolling average of last 100)
        await this.updateRestaurantRMSE(queueEntry.restaurantId);
    }

    private async updateRestaurantRMSE(restaurantId: string) {
        const recentLogs = await prisma.aiEstimationLog.findMany({
            where: {
                restaurantId,
                errorMinutes: { not: null }
            },
            orderBy: { createdAt: 'desc' },
            take: 100,
            select: { errorMinutes: true }
        });

        if (recentLogs.length === 0) return;

        const squaredErrors = recentLogs.map(l => Math.pow(l.errorMinutes || 0, 2));
        const rmse = Math.sqrt(squaredErrors.reduce((a, b) => a + b, 0) / recentLogs.length);

        const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
        const mlData = (restaurant?.ml_model_data as any) || {};

        await prisma.restaurant.update({
            where: { id: restaurantId },
            data: {
                ml_model_data: {
                    ...mlData,
                    rmse_last_100: rmse
                }
            }
        });

        // Emit to management for dashboard update
        const { getIO } = require('../lib/socket');
        const { emitAnalyticsUpdate } = require('../socket/index');
        try {
            const io = getIO();
            emitAnalyticsUpdate(io, restaurantId, { type: 'rmse-update', rmse });
        } catch (e) {
            // IO not yet initialized, skip emission
        }
    }
}

export const accuracyTrackerService = new AccuracyTrackerService();
