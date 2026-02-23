import { prisma } from '../../lib/prisma';

export class PersonalizationService {
    /**
     * Suggests "Order-Ahead" items for a customer based on history and kitchen load.
     */
    async getOrderAheadRecommendations(userId: string, restaurantId: string) {
        // 1. Get user preferences and order history
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                orders: {
                    where: { restaurantId },
                    include: { items: { include: { menuItem: true } } },
                    orderBy: { createdAt: 'desc' },
                    take: 5
                }
            }
        });

        // 2. Extract popular items from history
        const historyItems = user?.orders.flatMap(o => o.items.map(i => i.menuItem)) || [];

        // 3. Get current kitchen load (Feature 7)
        // For now, we fetch popular items that are "Quick Prep" if the kitchen is busy
        const recommendations = await prisma.menuItem.findMany({
            where: {
                restaurantId,
                isAvailable: true,
                preparationTime: { lte: 15 }, // "Quick Prep" items
            },
            take: 3
        });

        return recommendations.map(item => ({
            ...item,
            recommendationReason: historyItems.some(h => h.id === item.id)
                ? 'Based on your favorites'
                : 'Quickly prepared for your wait'
        }));
    }
}

export const personalizationService = new PersonalizationService();
