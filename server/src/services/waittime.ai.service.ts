import { prisma } from '../lib/prisma';
import { QueueStatus, TableStatus } from '@prisma/client';

/**
 * AI-Powered Wait Time Estimation Service
 * 
 * Uses machine learning principles to predict accurate wait times based on:
 * - Historical data (time of day, day of week, party size patterns)
 * - Current restaurant state (available tables, queue length, occupancy)
 * - Real-time learning (tracks actual vs predicted and adjusts)
 */

interface WaitTimeFactors {
  restaurantId: string;
  partySize: number;
  currentQueueLength: number;
  availableTables: number;
  totalTables: number;
  currentTime?: Date;
}

interface HistoricalPattern {
  avgWaitTime: number;
  sampleSize: number;
  avgAccuracy: number;
}

/**
 * Calculate AI-based estimated wait time for a customer joining the queue
 */
export const calculateEstimatedWaitTime = async (
  factors: WaitTimeFactors
): Promise<number> => {
  const {
    restaurantId,
    partySize,
    currentQueueLength,
    availableTables,
    totalTables,
    currentTime = new Date(),
  } = factors;

  // Get restaurant's baseline average
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { averageWaitTime: true },
  });

  const baselineWaitTime = restaurant?.averageWaitTime || 30;

  // Extract time patterns
  const hour = currentTime.getHours();
  const dayOfWeek = currentTime.getDay();

  try {
    // Parallel fetch of relevant historical data
    const [
      similarTimePattern,
      similarPartySizePattern,
      recentAccuracy,
      currentTableTurnover,
    ] = await Promise.all([
      getHistoricalPatternByTime(restaurantId, dayOfWeek, hour),
      getHistoricalPatternByPartySize(restaurantId, partySize),
      getRecentPredictionAccuracy(restaurantId),
      getCurrentTableTurnoverRate(restaurantId),
    ]);

    // Calculate weighted estimate using multiple factors
    let estimatedWaitTime = calculateWeightedEstimate({
      baselineWaitTime,
      similarTimePattern,
      similarPartySizePattern,
      currentQueueLength,
      availableTables,
      totalTables,
      currentTableTurnover,
      partySize,
    });

    // Apply accuracy adjustment based on recent prediction performance
    if (recentAccuracy && recentAccuracy.avgAccuracy > 0) {
      estimatedWaitTime = applyAccuracyAdjustment(
        estimatedWaitTime,
        recentAccuracy.avgAccuracy
      );
    }

    // Apply real-time dynamic adjustments
    estimatedWaitTime = applyDynamicAdjustments({
      estimatedWaitTime,
      availableTables,
      totalTables,
      currentQueueLength,
      partySize,
    });

    // Round to nearest 5 minutes and ensure minimum 5 minutes
    estimatedWaitTime = Math.max(5, Math.round(estimatedWaitTime / 5) * 5);

    return estimatedWaitTime;
  } catch (error) {
    console.error('Error calculating AI wait time:', error);
    // Fallback to simple calculation
    return Math.max(5, currentQueueLength * baselineWaitTime);
  }
};

/**
 * Get historical wait time patterns for similar time slots
 */
const getHistoricalPatternByTime = async (
  restaurantId: string,
  dayOfWeek: number,
  hour: number
): Promise<HistoricalPattern | null> => {
  // Look at ±1 hour window and same day of week for past 8 weeks
  const result = await prisma.waitTimeAnalytics.aggregate({
    where: {
      restaurantId,
      dayOfWeek,
      hour: {
        gte: Math.max(0, hour - 1),
        lte: Math.min(23, hour + 1),
      },
      createdAt: {
        gte: new Date(Date.now() - 8 * 7 * 24 * 60 * 60 * 1000), // Last 8 weeks
      },
    },
    _avg: {
      actualWaitTime: true,
      predictionAccuracy: true,
    },
    _count: true,
  });

  if (!result._count || result._count === 0) {
    return null;
  }

  return {
    avgWaitTime: result._avg.actualWaitTime || 0,
    sampleSize: result._count,
    avgAccuracy: result._avg.predictionAccuracy || 0,
  };
};

/**
 * Get historical wait time patterns for similar party sizes
 */
const getHistoricalPatternByPartySize = async (
  restaurantId: string,
  partySize: number
): Promise<HistoricalPattern | null> => {
  // Group party sizes: 1-2, 3-4, 5-6, 7+
  const sizeRange = getSizeRange(partySize);

  const result = await prisma.waitTimeAnalytics.aggregate({
    where: {
      restaurantId,
      partySize: {
        gte: sizeRange.min,
        lte: sizeRange.max,
      },
      createdAt: {
        gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
      },
    },
    _avg: {
      actualWaitTime: true,
      predictionAccuracy: true,
    },
    _count: true,
  });

  if (!result._count || result._count === 0) {
    return null;
  }

  return {
    avgWaitTime: result._avg.actualWaitTime || 0,
    sampleSize: result._count,
    avgAccuracy: result._avg.predictionAccuracy || 0,
  };
};

/**
 * Get recent prediction accuracy to adjust future estimates
 */
const getRecentPredictionAccuracy = async (
  restaurantId: string
): Promise<{ avgAccuracy: number; avgError: number } | null> => {
  const result = await prisma.waitTimeAnalytics.aggregate({
    where: {
      restaurantId,
      createdAt: {
        gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
      },
    },
    _avg: {
      predictionAccuracy: true,
      predictionError: true,
    },
    _count: true,
  });

  if (!result._count || result._count === 0) {
    return null;
  }

  return {
    avgAccuracy: result._avg.predictionAccuracy || 0,
    avgError: result._avg.predictionError || 0,
  };
};

/**
 * Calculate current table turnover rate (how fast tables are becoming available)
 */
const getCurrentTableTurnoverRate = async (
  restaurantId: string
): Promise<number> => {
  // Get recently completed queue entries (last 2 hours)
  const recentCompletions = await prisma.queue.findMany({
    where: {
      restaurantId,
      status: QueueStatus.SEATED,
      seatedAt: {
        gte: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
      completedAt: {
        not: null,
      },
    },
    select: {
      seatedAt: true,
      completedAt: true,
    },
    orderBy: {
      completedAt: 'desc',
    },
    take: 20,
  });

  if (recentCompletions.length === 0) {
    return 45; // Default: 45 minutes per table
  }

  // Calculate average time customers spend at tables
  const tableTimes = recentCompletions
    .filter((q) => q.seatedAt && q.completedAt)
    .map((q) => {
      const timeSpent =
        (q.completedAt!.getTime() - q.seatedAt!.getTime()) / (1000 * 60); // Minutes
      return timeSpent;
    });

  if (tableTimes.length === 0) {
    return 45;
  }

  const avgTableTime = tableTimes.reduce((a, b) => a + b, 0) / tableTimes.length;
  return Math.round(avgTableTime);
};

/**
 * Calculate weighted estimate combining multiple data sources
 */
const calculateWeightedEstimate = (params: {
  baselineWaitTime: number;
  similarTimePattern: HistoricalPattern | null;
  similarPartySizePattern: HistoricalPattern | null;
  currentQueueLength: number;
  availableTables: number;
  totalTables: number;
  currentTableTurnover: number;
  partySize: number;
}): number => {
  const {
    baselineWaitTime,
    similarTimePattern,
    similarPartySizePattern,
    currentQueueLength,
    availableTables,
    totalTables,
    currentTableTurnover,
    partySize,
  } = params;

  let totalWeight = 0;
  let weightedSum = 0;

  // 1. Historical time-based pattern (weight: 0.35 if enough samples)
  if (similarTimePattern && similarTimePattern.sampleSize >= 5) {
    const weight = 0.35 * Math.min(1, similarTimePattern.sampleSize / 20);
    weightedSum += similarTimePattern.avgWaitTime * weight;
    totalWeight += weight;
  }

  // 2. Historical party-size pattern (weight: 0.25 if enough samples)
  if (similarPartySizePattern && similarPartySizePattern.sampleSize >= 3) {
    const weight = 0.25 * Math.min(1, similarPartySizePattern.sampleSize / 10);
    weightedSum += similarPartySizePattern.avgWaitTime * weight;
    totalWeight += weight;
  }

  // 3. Real-time queue calculation (weight: 0.4)
  const queueBasedEstimate = calculateQueueBasedEstimate(
    currentQueueLength,
    currentTableTurnover,
    availableTables,
    partySize
  );
  const queueWeight = 0.4;
  weightedSum += queueBasedEstimate * queueWeight;
  totalWeight += queueWeight;

  // If not enough data, use baseline
  if (totalWeight < 0.5) {
    return currentQueueLength > 0
      ? currentQueueLength * baselineWaitTime
      : baselineWaitTime;
  }

  return weightedSum / totalWeight;
};

/**
 * Calculate estimate based on current queue and table availability
 */
const calculateQueueBasedEstimate = (
  queueLength: number,
  tableTurnover: number,
  availableTables: number,
  partySize: number
): number => {
  // If tables are available, minimal wait
  if (availableTables > 0) {
    return 5;
  }

  // Calculate based on queue position and table turnover
  // Larger parties typically wait longer
  const partySizeMultiplier = partySize <= 2 ? 1.0 : partySize <= 4 ? 1.2 : 1.5;

  return queueLength * tableTurnover * partySizeMultiplier;
};

/**
 * Apply accuracy adjustment based on recent prediction performance
 */
const applyAccuracyAdjustment = (
  estimate: number,
  recentAccuracy: number
): number => {
  // If we've been consistently over-estimating (accuracy > 1), reduce estimate
  // If we've been under-estimating (accuracy < 1), increase estimate
  if (recentAccuracy > 1.2) {
    return estimate * 0.9; // Reduce by 10%
  } else if (recentAccuracy < 0.8) {
    return estimate * 1.1; // Increase by 10%
  }
  return estimate;
};

/**
 * Apply dynamic real-time adjustments
 */
const applyDynamicAdjustments = (params: {
  estimatedWaitTime: number;
  availableTables: number;
  totalTables: number;
  currentQueueLength: number;
  partySize: number;
}): number => {
  let { estimatedWaitTime } = params;
  const { availableTables, totalTables, currentQueueLength, partySize } = params;

  // Adjustment 1: High occupancy penalty
  const occupancyRate = 1 - availableTables / totalTables;
  if (occupancyRate > 0.9) {
    estimatedWaitTime *= 1.2; // Increase by 20% when nearly full
  }

  // Adjustment 2: Long queue penalty
  if (currentQueueLength > 10) {
    estimatedWaitTime *= 1.1; // Increase by 10% for very long queues
  }

  // Adjustment 3: Large party adjustment
  if (partySize > 6) {
    estimatedWaitTime *= 1.3; // Large parties typically wait significantly longer
  }

  // Adjustment 4: Peak time detection (if too many people waiting relative to capacity)
  const queueToCapacityRatio = currentQueueLength / totalTables;
  if (queueToCapacityRatio > 2) {
    estimatedWaitTime *= 1.15; // Peak time - increase by 15%
  }

  return estimatedWaitTime;
};

/**
 * Record actual wait time for learning and accuracy tracking
 */
export const recordActualWaitTime = async (queueEntryId: string) => {
  try {
    const queueEntry = await prisma.queue.findUnique({
      where: { id: queueEntryId },
      include: {
        restaurant: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!queueEntry || !queueEntry.seatedAt || queueEntry.status !== QueueStatus.SEATED) {
      return;
    }

    // Calculate actual wait time
    const actualWaitTime = Math.round(
      (queueEntry.seatedAt.getTime() - queueEntry.joinedAt.getTime()) / (1000 * 60)
    );

    // Update queue entry with actual wait time
    await prisma.queue.update({
      where: { id: queueEntryId },
      data: { actualWaitTime },
    });

    // Only record analytics if we had an estimate
    if (!queueEntry.estimatedWaitTime) {
      return;
    }

    // Get restaurant state at time of joining for context
    const restaurantState = await getRestaurantStateAtTime(
      queueEntry.restaurantId,
      queueEntry.joinedAt
    );

    const estimatedWaitTime = queueEntry.estimatedWaitTime;
    const predictionError = Math.abs(estimatedWaitTime - actualWaitTime);
    const predictionAccuracy = 1 - predictionError / Math.max(actualWaitTime, 1);

    // Record analytics for ML learning
    await prisma.waitTimeAnalytics.create({
      data: {
        restaurantId: queueEntry.restaurantId,
        date: new Date(queueEntry.joinedAt.setHours(0, 0, 0, 0)),
        hour: queueEntry.joinedAt.getHours(),
        dayOfWeek: queueEntry.joinedAt.getDay(),
        partySize: queueEntry.partySize,
        queuePosition: queueEntry.queuePosition,
        peopleAheadInQueue: queueEntry.queuePosition - 1,
        estimatedWaitTime,
        actualWaitTime,
        availableTables: restaurantState.availableTables,
        totalTables: restaurantState.totalTables,
        occupiedTables: restaurantState.occupiedTables,
        queueLength: restaurantState.queueLength,
        predictionError,
        predictionAccuracy,
      },
    });

    console.log(
      `📊 Recorded wait time analytics: Estimated ${estimatedWaitTime}min, Actual ${actualWaitTime}min, Accuracy: ${(predictionAccuracy * 100).toFixed(1)}%`
    );

    // Update restaurant's rolling average wait time
    await updateRestaurantAverageWaitTime(queueEntry.restaurantId);
  } catch (error) {
    console.error('Error recording wait time analytics:', error);
    // Don't throw - this is analytics tracking, shouldn't break main flow
  }
};

/**
 * Get restaurant state (table availability, queue length) at a specific time
 */
const getRestaurantStateAtTime = async (
  restaurantId: string,
  timestamp: Date
): Promise<{
  availableTables: number;
  totalTables: number;
  occupiedTables: number;
  queueLength: number;
}> => {
  try {
    const [totalTables, occupiedTables, queueLength] = await Promise.all([
      prisma.table.count({ where: { restaurantId } }),
      prisma.table.count({
        where: {
          restaurantId,
          status: { in: [TableStatus.OCCUPIED, TableStatus.RESERVED] },
        },
      }),
      prisma.queue.count({
        where: {
          restaurantId,
          status: QueueStatus.WAITING,
          joinedAt: { lte: timestamp },
        },
      }),
    ]);

    return {
      totalTables,
      occupiedTables,
      availableTables: totalTables - occupiedTables,
      queueLength,
    };
  } catch (error) {
    // Fallback values if queries fail
    return {
      totalTables: 10,
      occupiedTables: 5,
      availableTables: 5,
      queueLength: 0,
    };
  }
};

/**
 * Update restaurant's average wait time based on recent actual data
 */
const updateRestaurantAverageWaitTime = async (restaurantId: string) => {
  try {
    // Calculate average from last 30 days of actual data
    const result = await prisma.waitTimeAnalytics.aggregate({
      where: {
        restaurantId,
        createdAt: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
      },
      _avg: {
        actualWaitTime: true,
      },
    });

    const newAverage = result._avg.actualWaitTime;
    if (newAverage && newAverage > 0) {
      await prisma.restaurant.update({
        where: { id: restaurantId },
        data: {
          averageWaitTime: Math.round(newAverage),
        },
      });
    }
  } catch (error) {
    console.error('Error updating restaurant average wait time:', error);
  }
};

/**
 * Get party size range for grouping
 */
const getSizeRange = (partySize: number): { min: number; max: number } => {
  if (partySize <= 2) return { min: 1, max: 2 };
  if (partySize <= 4) return { min: 3, max: 4 };
  if (partySize <= 6) return { min: 5, max: 6 };
  return { min: 7, max: 20 };
};

/**
 * Get wait time accuracy metrics for a restaurant
 */
export const getWaitTimeAccuracyMetrics = async (restaurantId: string) => {
  const [last7Days, last30Days, byTimeOfDay, byPartySize] = await Promise.all([
    prisma.waitTimeAnalytics.aggregate({
      where: {
        restaurantId,
        createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
      _avg: {
        predictionAccuracy: true,
        predictionError: true,
        actualWaitTime: true,
      },
      _count: true,
    }),
    prisma.waitTimeAnalytics.aggregate({
      where: {
        restaurantId,
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      _avg: {
        predictionAccuracy: true,
        predictionError: true,
      },
      _count: true,
    }),
    prisma.waitTimeAnalytics.groupBy({
      by: ['hour'],
      where: {
        restaurantId,
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      _avg: {
        actualWaitTime: true,
        predictionAccuracy: true,
      },
    }),
    prisma.waitTimeAnalytics.groupBy({
      by: ['partySize'],
      where: {
        restaurantId,
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      _avg: {
        actualWaitTime: true,
        predictionAccuracy: true,
      },
    }),
  ]);

  return {
    last7Days: {
      avgAccuracy: last7Days._avg.predictionAccuracy
        ? (last7Days._avg.predictionAccuracy * 100).toFixed(1) + '%'
        : 'N/A',
      avgError: last7Days._avg.predictionError
        ? Math.round(last7Days._avg.predictionError) + ' min'
        : 'N/A',
      avgWaitTime: last7Days._avg.actualWaitTime
        ? Math.round(last7Days._avg.actualWaitTime) + ' min'
        : 'N/A',
      sampleSize: last7Days._count,
    },
    last30Days: {
      avgAccuracy: last30Days._avg.predictionAccuracy
        ? (last30Days._avg.predictionAccuracy * 100).toFixed(1) + '%'
        : 'N/A',
      avgError: last30Days._avg.predictionError
        ? Math.round(last30Days._avg.predictionError) + ' min'
        : 'N/A',
      sampleSize: last30Days._count,
    },
    byTimeOfDay: byTimeOfDay.map((h) => ({
      hour: h.hour,
      avgWaitTime: h._avg.actualWaitTime
        ? Math.round(h._avg.actualWaitTime)
        : 0,
      accuracy: h._avg.predictionAccuracy
        ? (h._avg.predictionAccuracy * 100).toFixed(1) + '%'
        : 'N/A',
    })),
    byPartySize: byPartySize.map((p) => ({
      partySize: p.partySize,
      avgWaitTime: p._avg.actualWaitTime
        ? Math.round(p._avg.actualWaitTime)
        : 0,
      accuracy: p._avg.predictionAccuracy
        ? (p._avg.predictionAccuracy * 100).toFixed(1) + '%'
        : 'N/A',
    })),
  };
};
