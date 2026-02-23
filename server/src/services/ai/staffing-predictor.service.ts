import { prisma } from '../../lib/prisma';

export class StaffingPredictorService {
    /**
     * Predicts staffing needs for the next 24 hours based on predicted occupancy.
     */
    async getStaffingRecommendations(restaurantId: string) {
        const predictions = [];
        const now = new Date();

        // Baseline: 1 staff per 10 guests
        const staffingRatio = 10;

        for (let i = 0; i < 24; i++) {
            const targetDate = new Date(now);
            targetDate.setHours(now.getHours() + i, 0, 0, 0);
            const hour = targetDate.getHours();

            // Simulate demand level (Feature 5)
            let demand = 'MODERATE';
            let guests = 20;

            if (hour >= 12 && hour <= 14) {
                demand = 'HIGH';
                guests = 50;
            } else if (hour >= 19 && hour <= 21) {
                demand = 'EXTREME';
                guests = 70;
            } else if (hour >= 23 || hour <= 7) {
                demand = 'LOW';
                guests = 5;
            }

            const recommendedStaff = Math.ceil(guests / staffingRatio);

            const rec = await prisma.staffingRecommendation.create({
                data: {
                    restaurantId,
                    targetDate,
                    predictedDemand: demand,
                    recommendedStaffCount: recommendedStaff,
                    reasoning: `${demand} demand predicted based on peak hour analysis. Suggested staff: ${recommendedStaff}.`,
                }
            });

            predictions.push(rec);
        }

        return predictions;
    }
}

export const staffingPredictorService = new StaffingPredictorService();
