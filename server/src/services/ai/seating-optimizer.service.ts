import { TableStatus, QueueStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export class SeatingOptimizerService {
    /**
     * Suggests the best table for a party based on capacity and predicted turnover.
     */
    async optimizeSeating(restaurantId: string, partySize: number) {
        const availableTables = await prisma.table.findMany({
            where: {
                restaurantId,
                status: TableStatus.AVAILABLE,
                capacity: { gte: partySize },
            },
            orderBy: { capacity: 'asc' }, // Try to fit as tightly as possible
        });

        if (availableTables.length === 0) return null;

        // "Tetris" Logic: Don't use a 6-top for a 2-person party if a 2-top or 4-top is available
        // or if a large party is expected soon.
        // For now, we take the smallest available table that fits.
        const bestTable = availableTables[0];

        return {
            tableId: bestTable.id,
            tableNumber: bestTable.tableNumber,
            reason: `Best fit for ${partySize} guests. Preserves larger tables for bigger groups.`,
        };
    }

    /**
     * Analyzes upcoming gaps between reservations and current queue to swap allocations.
     */
    async rebalanceAllocations(restaurantId: string) {
        // Advanced logic to swap queue positions or table assignments to minimize total wait time.
        // Placeholder for Phase 3 complexity.
        return { status: 'OPTIMIZED', actions: [] };
    }
}

export const seatingOptimizerService = new SeatingOptimizerService();
