import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { UserRole } from '@prisma/client';
import { staffingPredictorService } from '../services/ai/staffing-predictor.service';
import { prepSyncService } from '../services/ai/prep-sync.service';

const router = Router();

// Get staffing recommendations
router.get('/:restaurantId/ai/staffing', authenticate, authorize(UserRole.RESTAURANT_OWNER, UserRole.MANAGER), async (req, res) => {
    try {
        const { restaurantId } = req.params;
        const recommendations = await staffingPredictorService.getStaffingRecommendations(restaurantId);
        res.json({ success: true, data: recommendations });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch staffing recommendations' });
    }
});

// Get live prep alerts
router.get('/:restaurantId/ai/prep-sync', authenticate, authorize(UserRole.RESTAURANT_OWNER, UserRole.MANAGER, UserRole.KITCHEN_STAFF), async (req, res) => {
    try {
        const { restaurantId } = req.params;
        const alerts = await prepSyncService.getLivePrepAlerts(restaurantId);
        res.json({ success: true, data: alerts });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to fetch prep alerts' });
    }
});

// Log menu interaction
router.post('/interaction', authenticate, async (req, res) => {
    try {
        const { restaurantId, menuItemId, interactionType } = req.body;
        const interaction = await prepSyncService.logInteraction(
            restaurantId,
            (req as any).user.userId,
            menuItemId,
            interactionType
        );
        res.json({ success: true, data: interaction });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to log interaction' });
    }
});

export default router;
