import { prisma } from '../lib/prisma';
import { QueueStatus, ProximityStatus } from '@prisma/client';
import { getIO } from '../lib/socket';
import { emitToUser, emitToRestaurantManagement } from '../socket';

// Configuration: 200 meters is considered "NEAR"
const NEARBY_THRESHOLD_METERS = 200;
const ARRIVAL_DEADLINE_MINUTES = 5;

/**
 * Interface for location data
 */
interface Location {
    latitude: number;
    longitude: number;
}

export class ProximityService {
    /**
     * Calculates distance between two points using Haversine formula
     */
    private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
        const R = 6371e3; // Earth radius in meters
        const φ1 = (lat1 * Math.PI) / 180;
        const φ2 = (lat2 * Math.PI) / 180;
        const Δφ = ((lat2 - lat1) * Math.PI) / 180;
        const Δλ = ((lon2 - lon1) * Math.PI) / 180;

        const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return R * c; // Distance in meters
    }

    /**
     * Updates customer's location and evaluates proximity status
     */
    async updateCustomerLocation(queueId: string, location: Location) {
        const queueEntry = await prisma.queue.findUnique({
            where: { id: queueId },
            include: { restaurant: true }
        });

        if (!queueEntry || !queueEntry.restaurant.latitude || !queueEntry.restaurant.longitude) {
            return null;
        }

        const distance = this.calculateDistance(
            location.latitude,
            location.longitude,
            queueEntry.restaurant.latitude,
            queueEntry.restaurant.longitude
        );

        let newProximityStatus: ProximityStatus = ProximityStatus.FAR;
        let newQueueStatus = queueEntry.status;

        if (distance <= NEARBY_THRESHOLD_METERS) {
            newProximityStatus = ProximityStatus.NEAR;
            // If they were just waiting, upgrade them to NEAR_BY if they aren't already called/seated
            if (queueEntry.status === QueueStatus.WAITING) {
                newQueueStatus = QueueStatus.NEAR_BY;
            }
        }

        const updatedEntry = await prisma.queue.update({
            where: { id: queueId },
            data: {
                lastLatitude: location.latitude,
                lastLongitude: location.longitude,
                lastLocationUpdatedAt: new Date(),
                proximityStatus: newProximityStatus,
                status: newQueueStatus
            }
        });

        // Notify restaurant management if the status changed to NEAR_BY
        if (newQueueStatus === QueueStatus.NEAR_BY && queueEntry.status !== QueueStatus.NEAR_BY) {
            emitToRestaurantManagement(getIO(), queueEntry.restaurantId, 'queue:customer-approaching', {
                queueId,
                customerName: (await prisma.user.findUnique({ where: { id: queueEntry.customerId } }))?.fullName,
                distance: Math.round(distance)
            });
        }

        return updatedEntry;
    }

    /**
     * Sets the deadline for a customer to arrive after a table becomes free
     */
    async setArrivalDeadline(queueId: string) {
        const deadline = new Date(Date.now() + ARRIVAL_DEADLINE_MINUTES * 60000);

        return prisma.queue.update({
            where: { id: queueId },
            data: { arrivalDeadlineAt: deadline }
        });
    }

    /**
     * Checks if a customer has missed their arrival deadline
     */
    isDeadlineMissed(queueEntry: { arrivalDeadlineAt: Date | null, proximityStatus: ProximityStatus }): boolean {
        if (!queueEntry.arrivalDeadlineAt) return false;

        // If they are already NEAR or ARRIVED, they haven't "missed" it in the sense of being skipped
        if (queueEntry.proximityStatus === ProximityStatus.NEAR || queueEntry.proximityStatus === ProximityStatus.ARRIVED) {
            return false;
        }

        return new Date() > queueEntry.arrivalDeadlineAt;
    }
}

export const proximityService = new ProximityService();
