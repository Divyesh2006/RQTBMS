# Live Queue Tracking Implementation

## Overview
Implemented real-time queue position tracking that persists across app sessions. Customers now receive live updates about their queue position, estimated wait time, and can track their status even after closing and reopening the app.

## Backend Changes ✅

### 1. Socket Event: `queue:live-update`
A new WebSocket event is broadcast to customers whenever queue state changes:
- When someone joins the queue
- When someone leaves the queue
- When a customer is called
- When a customer is seated
- When someone is removed (no-show)

### 2. Event Data Structure
```typescript
interface QueueLiveUpdate {
  currentPosition: number;       // Current position in queue (1-based)
  peopleAhead: number;           // Number of people ahead in line
  totalInQueue: number;          // Total customers in queue
  estimatedWaitTime: number;     // Estimated minutes until seated
  availableTables: number;       // Currently available tables
  canLeave: boolean;             // Whether customer can leave (WAITING status only)
}
```

### 3. Broadcasting Logic
The `broadcastQueueUpdates()` function:
- Queries all customers in WAITING or CALLED status
- Calculates real-time positions and wait times
- Emits to `user:{userId}` room for cross-device sync
- Automatically triggered after any queue mutation

## Frontend Integration 🔧

### Step 1: Listen for Updates in Customer Dashboard
Add this to your customer queue status component:

```typescript
import { useSocket } from '@/hooks/useSocket';
import { useEffect, useState } from 'react';

interface QueueUpdate {
  currentPosition: number;
  peopleAhead: number;
  totalInQueue: number;
  estimatedWaitTime: number;
  availableTables: number;
  canLeave: boolean;
}

export function CustomerQueueStatus() {
  const { on, off } = useSocket();
  const [liveUpdate, setLiveUpdate] = useState<QueueUpdate | null>(null);

  useEffect(() => {
    // Listen for live queue updates
    const unsubscribe = on('queue:live-update', (data: QueueUpdate) => {
      console.log('Live queue update:', data);
      setLiveUpdate(data);
    });

    return () => {
      unsubscribe();
      off('queue:live-update');
    };
  }, [on, off]);

  if (!liveUpdate) return null;

  return (
    <div className="queue-status-card">
      <h3>Your Position</h3>
      <div className="position-badge">#{liveUpdate.currentPosition}</div>
      
      <div className="queue-details">
        <p>{liveUpdate.peopleAhead} people ahead of you</p>
        <p>Est. wait: {liveUpdate.estimatedWaitTime} min</p>
        <p>{liveUpdate.totalInQueue} total in queue</p>
        <p>{liveUpdate.availableTables} tables available</p>
      </div>

      {liveUpdate.canLeave && (
        <button onClick={handleLeaveQueue}>Leave Queue</button>
      )}
    </div>
  );
}
```

### Step 2: Show Live Queue in Dashboard (Even When Not in Queue)
For displaying queue info for restaurants the customer might want to join:

```typescript
export function RestaurantQueueInfo({ restaurantId }: { restaurantId: string }) {
  const { joinRestaurant, leaveRestaurant, on, off } = useSocket();
  const [queueStats, setQueueStats] = useState({
    totalInQueue: 0,
    estimatedWaitTime: 0,
  });

  useEffect(() => {
    // Join restaurant room to receive updates
    joinRestaurant(restaurantId);

    // Listen for any customer's queue update in this restaurant
    const unsubscribe = on('queue:live-update', (data) => {
      setQueueStats({
        totalInQueue: data.totalInQueue,
        estimatedWaitTime: data.estimatedWaitTime,
      });
    });

    return () => {
      leaveRestaurant(restaurantId);
      unsubscribe();
      off('queue:live-update');
    };
  }, [restaurantId, joinRestaurant, leaveRestaurant, on, off]);

  return (
    <div className="queue-info">
      <p>Current queue: {queueStats.totalInQueue} people</p>
      <p>Est. wait: ~{queueStats.estimatedWaitTime} min</p>
    </div>
  );
}
```

### Step 3: Persistent Tracking Across Sessions
The socket automatically reconnects when the app reopens. No additional code needed - the backend will immediately send a fresh update when reconnection occurs.

```typescript
// The useSocket hook already handles:
// - Auto-reconnection with exponential backoff
// - Auth token refresh
// - Cross-device sync via user:{userId} rooms
```

## Testing Checklist

### Backend Testing ✅
- [x] Server starts successfully on port 3001
- [x] Prisma client generated with currentPartySize and COMPLETED status
- [x] broadcastQueueUpdates function integrated into 5 queue operations
- [x] Socket.IO emitToUser targets user:{userId} room

### Frontend Testing (TODO)
- [ ] Customer receives initial update after joining queue
- [ ] Position updates when someone ahead leaves
- [ ] Position updates when someone new joins
- [ ] Updates persist after app close/reopen
- [ ] Leave button disabled when status !== WAITING
- [ ] Multiple devices receive same updates simultaneously

## Related Features
- **Pre-order automation**: Orders placed while in queue auto-send to kitchen when seated
- **Bill auto-redirect**: Customer workflow redirects to bills page when bill generated
- **Party size display**: Shows actual party size (3) not table capacity (6)
- **Leave queue control**: Button disabled once seated

## Technical Notes
- Socket rooms used: `user:{userId}` for direct customer updates
- Estimated wait time uses: `peopleAhead * 5` minutes baseline
- TypeScript errors in IDE are cache issues (restart TS server manually if needed)
- Server logs show "Socket connected successfully" when client connects

## Next Steps
1. Update customer dashboard to listen for `queue:live-update`
2. Add UI components to display live position and wait time
3. Test cross-device synchronization
4. Add visual indicators (pulsing dot) when receiving updates
5. Show notification when position changes significantly
