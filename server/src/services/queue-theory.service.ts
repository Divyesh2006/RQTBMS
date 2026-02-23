import { prisma } from '../lib/prisma';

export class QueueTheoryService {
    /**
     * Erlang-C Formula Implementation
     * Calculates the probability that a customer has to wait.
     * 
     * @param lambda Arrival rate (customers per minute)
     * @param mu Service rate per server (1 / avg meal duration)
     * @param c Number of servers (available tables)
     */
    erlangC(lambda: number, mu: number, c: number): number {
        const rho = lambda / (c * mu);
        if (rho >= 1) return 1; // Unstable system

        // Factorial helper
        const factorial = (n: number): number => {
            if (n === 0) return 1;
            let res = 1;
            for (let i = 1; i <= n; i++) res *= i;
            return res;
        };

        const term1 = Math.pow(c * rho, c) / (factorial(c) * (1 - rho));

        let sum = 0;
        for (let k = 0; k < c; k++) {
            sum += Math.pow(c * rho, k) / factorial(k);
        }

        return term1 / (sum + term1);
    }

    /**
     * Expected Wait Time in Queue Wq
     */
    calculateExpectedWait(lambda: number, mu: number, c: number): number {
        const Pc = this.erlangC(lambda, mu, c);
        const waitTime = Pc / (c * mu - lambda);
        return Math.max(0, waitTime);
    }

    /**
     * High-level method to calculate wait for a restaurant
     */
    async expectedWait(restaurantId: string, partySize: number): Promise<number> {
        const thirtyMinsAgo = new Date(Date.now() - 30 * 60000);

        // Arrival rate: lambda
        const recentJoins = await prisma.queue.count({
            where: {
                restaurantId,
                joinedAt: { gte: thirtyMinsAgo }
            }
        });
        const lambda = recentJoins / 30;

        // Service rate: mu (1 / avg meal duration)
        // For demo/simplicity using 45 mins. Real version would pull from average actualWaitTime
        const mu = 1 / 45;

        // Capacity: c (number of tables suitable for partySize)
        const tableCount = await prisma.table.count({
            where: {
                restaurantId,
                capacity: { gte: partySize }
            }
        });

        const wait = this.calculateExpectedWait(lambda, mu, tableCount || 1);
        return Math.round(wait);
    }

    validateWithAI(aiMinutes: number, erlangMinutes: number): 'high' | 'medium' | 'low' {
        const diff = Math.abs(aiMinutes - erlangMinutes);
        if (diff < 5) return 'high';
        if (diff < 10) return 'medium';
        return 'low';
    }
}

export const queueTheoryService = new QueueTheoryService();
