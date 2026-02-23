import { prisma } from '../../lib/prisma';

export class PrepSyncService {
    /**
     * Logs a menu interaction (from customer browsing).
     */
    async logInteraction(restaurantId: string, userId: string, menuItemId: string, type: string) {
        return await prisma.menuInteraction.create({
            data: {
                restaurantId,
                userId,
                menuItemId,
                interactionType: type,
            }
        });
    }

    /**
     * Generates "Prep Heatmap" for the kitchen based on recent interactions.
     */
    async getLivePrepAlerts(restaurantId: string) {
        const windowStart = new Date(Date.now() - 15 * 60 * 1000); // Last 15 mins

        const interactions = await prisma.menuInteraction.groupBy({
            by: ['menuItemId'],
            where: {
                restaurantId,
                createdAt: { gte: windowStart },
            },
            _count: {
                _all: true
            },
            orderBy: {
                _count: {
                    menuItemId: 'desc'
                }
            },
            take: 5
        });

        // Map to include item names
        const alerts = await Promise.all(interactions.map(async (i: any) => {
            const item = await prisma.menuItem.findUnique({
                where: { id: i.menuItemId },
                select: { name: true }
            });
            return {
                itemName: item?.name || 'Unknown',
                interestCount: i._count._all,
                recommendation: i._count._all > 5 ? 'High Interest: Prep Extra' : 'Monitor'
            };
        }));

        return alerts;
    }
}

export const prepSyncService = new PrepSyncService();
