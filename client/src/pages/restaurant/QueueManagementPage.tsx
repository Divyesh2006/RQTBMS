import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Filter,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  Skeleton,
} from '@/components/ui';
import toast from 'react-hot-toast';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import { useSocket } from '@/hooks/useSocket';
import type { QueueEntry, Table } from '@/types';
import { cn } from '@/utils/cn';

type StatusFilter = 'all' | 'WAITING' | 'NEAR_BY' | 'CALLED';
type FeedTone = 'neutral' | 'warning' | 'danger' | 'success';

interface FeedItem {
  id: string;
  at: number;
  title: string;
  detail: string;
  tone: FeedTone;
}

const getGuestName = (entry: QueueEntry) => {
  return (
    entry.customer?.fullName ||
    entry.user?.fullName ||
    entry.user?.name ||
    entry.guestName ||
    'Guest'
  );
};

const getGuestInitials = (name: string) => {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`.toUpperCase();
};

const getActualWaitMinutes = (entry: QueueEntry) => {
  const joinedAt = new Date(entry.joinedAt).getTime();
  if (!Number.isFinite(joinedAt)) return 0;
  return Math.max(0, Math.round((Date.now() - joinedAt) / 60000));
};

const getEstimatedWaitMinutes = (entry: QueueEntry) => {
  return entry.estimatedWaitTime || entry.restaurant?.averageWaitTime || entry.restaurant?.avgWaitTime || 20;
};

const getStatusLabel = (status: QueueEntry['status']) => {
  if (status === 'CALLED') return 'Notified';
  if (status === 'NEAR_BY') return 'Nearby';
  if (status === 'WAITING') return 'Waiting';
  return status;
};

const formatClock = (timestamp: number) => {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

const buildQueueFeed = (queueList: QueueEntry[]): FeedItem[] => {
  const items: FeedItem[] = [];

  for (const entry of queueList) {
    const guestName = getGuestName(entry);
    const joinedAt = new Date(entry.joinedAt).getTime();

    if (Number.isFinite(joinedAt)) {
      items.push({
        id: `join-${entry.id}-${joinedAt}`,
        at: joinedAt,
        title: 'New Arrival',
        detail: `Q-${entry.queuePosition}: ${guestName} (${entry.partySize} pax) joined queue`,
        tone: 'neutral',
      });
    }

    if (entry.calledAt) {
      const calledAt = new Date(entry.calledAt).getTime();
      if (Number.isFinite(calledAt)) {
        items.push({
          id: `called-${entry.id}-${calledAt}`,
          at: calledAt,
          title: 'Party Notified',
          detail: `Q-${entry.queuePosition}: ${guestName} (${entry.partySize} pax) notification sent`,
          tone: 'warning',
        });
      }
    }
  }

  return items.sort((a, b) => b.at - a.at).slice(0, 8);
};

export function QueueManagementPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const { socket, on, joinRestaurantManagement } = useSocket();
  const queryClient = useQueryClient();

  const [showAddGuest, setShowAddGuest] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [newGuest, setNewGuest] = useState({ name: '', phone: '', partySize: 2 });
  const [liveFeed, setLiveFeed] = useState<FeedItem[]>([]);

  const appendFeed = useCallback((title: string, detail: string, tone: FeedTone = 'neutral') => {
    setLiveFeed((prev) => {
      const next: FeedItem = {
        id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        at: Date.now(),
        title,
        detail,
        tone,
      };

      return [next, ...prev].slice(0, 12);
    });
  }, []);

  const { data: queue, isLoading: isQueueLoading } = useQuery({
    queryKey: ['queue', restaurantId],
    queryFn: () => restaurantService.getQueue(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 10000,
  });

  const { data: tables, isLoading: isTablesLoading } = useQuery({
    queryKey: ['tables', restaurantId],
    queryFn: () => restaurantService.getTables(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 15000,
  });

  const addToQueueMutation = useMutation({
    mutationFn: (data: { name: string; phone?: string; partySize: number }) =>
      restaurantService.addWalkIn(restaurantId!, data),
    onSuccess: (_response, payload) => {
      queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
      setShowAddGuest(false);
      setNewGuest({ name: '', phone: '', partySize: 2 });
      appendFeed('New Arrival', `${payload.name} (${payload.partySize} pax) joined queue`, 'neutral');
    },
  });

  const notifyGuestMutation = useMutation({
    mutationFn: (entry: QueueEntry) => restaurantService.notifyQueueGuest(restaurantId!, entry.id),
    onSuccess: (_response, entry) => {
      queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
      appendFeed('Party Notified', `Q-${entry.queuePosition}: ${getGuestName(entry)} (${entry.partySize} pax) notification sent`, 'warning');
    },
  });

  const seatGuestMutation = useMutation({
    mutationFn: (entry: QueueEntry) => restaurantService.seatGuest(restaurantId!, entry.id),
    onSuccess: (_response, entry) => {
      queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
      queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
      appendFeed('Party Seated', `${getGuestName(entry)} (${entry.partySize} pax) moved to service`, 'success');
    },
    onError: (error: any, entry) => {
      const message = error?.response?.data?.message || 'Unable to seat this party right now.';
      appendFeed('Seat Blocked', `${getGuestName(entry)} could not be seated: ${message}`, 'danger');
      toast.error(message);
    },
  });

  const removeFromQueueMutation = useMutation({
    mutationFn: (entry: QueueEntry) => restaurantService.removeFromQueue(restaurantId!, entry.id),
    onSuccess: (_response, entry) => {
      queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });
      appendFeed('No-Show', `Q-${entry.queuePosition}: ${getGuestName(entry)} removed from queue`, 'danger');
    },
  });

  useEffect(() => {
    if (!socket || !restaurantId) return;

    joinRestaurantManagement(restaurantId);

    const unsubscribers = [
      on('queue:updated', (payload: any) => {
        queryClient.invalidateQueries({ queryKey: ['queue', restaurantId] });

        if (payload?.action === 'new-entry') {
          appendFeed('New Arrival', `Q-${payload.queuePosition || '-'}: queue updated with new party`, 'neutral');
        }
      }),
      on('table:status-changed', () => {
        queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
        appendFeed('Floor Update', 'Table readiness synchronized in real time', 'neutral');
      }),
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe?.());
    };
  }, [socket, restaurantId, queryClient, joinRestaurantManagement, on, appendFeed]);

  const queueList: QueueEntry[] = useMemo(() => {
    const source = ((queue as any)?.data as QueueEntry[]) || [];
    return [...source].sort((a, b) => (a.queuePosition || 999) - (b.queuePosition || 999));
  }, [queue]);

  const tableList: Table[] = useMemo(() => {
    return (((tables as any)?.data as Table[]) || []);
  }, [tables]);

  const activeQueueCount = queueList.length;
  const waitingEntries = queueList.filter((entry) => entry.status === 'WAITING' || entry.status === 'NEAR_BY');
  const calledEntries = queueList.filter((entry) => entry.status === 'CALLED');

  const avgWaitTime = waitingEntries.length
    ? Math.round(waitingEntries.reduce((sum, entry) => sum + getActualWaitMinutes(entry), 0) / waitingEntries.length)
    : 0;

  const avgPredictedWait = waitingEntries.length
    ? Math.round(waitingEntries.reduce((sum, entry) => sum + getEstimatedWaitMinutes(entry), 0) / waitingEntries.length)
    : 0;

  const availableTables = tableList.filter((table) => table.status === 'AVAILABLE');
  const cleaningTables = tableList.filter((table) => table.status === 'CLEANING');
  const occupiedTables = tableList.filter((table) => table.status === 'OCCUPIED');
  const occupancyPct = tableList.length > 0 ? Math.round((occupiedTables.length / tableList.length) * 100) : 0;

  const normalizedSearch = searchText.trim().toLowerCase();

  const filteredQueue = useMemo(() => {
    return queueList.filter((entry) => {
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      if (normalizedSearch.length > 0 && !getGuestName(entry).toLowerCase().includes(normalizedSearch)) return false;
      return true;
    });
  }, [queueList, statusFilter, normalizedSearch]);

  const queueFeed = useMemo(() => buildQueueFeed(queueList), [queueList]);

  const activityFeed = useMemo(() => {
    return [...liveFeed, ...queueFeed].sort((a, b) => b.at - a.at).slice(0, 8);
  }, [liveFeed, queueFeed]);

  const bestFitNext = useMemo(() => {
    const candidates = [...waitingEntries].sort((a, b) => {
      const fairnessDelta = (b.fairnessScore || 0) - (a.fairnessScore || 0);
      if (fairnessDelta !== 0) return fairnessDelta;
      return getActualWaitMinutes(b) - getActualWaitMinutes(a);
    });

    return candidates[0] || null;
  }, [waitingEntries]);

  const riskMitigation = useMemo(() => {
    const candidates = [...waitingEntries].sort((a, b) => {
      const aRisk = getActualWaitMinutes(a) - getEstimatedWaitMinutes(a);
      const bRisk = getActualWaitMinutes(b) - getEstimatedWaitMinutes(b);
      return bRisk - aRisk;
    });

    if (candidates.length === 0) return null;
    if (bestFitNext && candidates[0].id === bestFitNext.id) return candidates[1] || null;
    return candidates[0];
  }, [waitingEntries, bestFitNext]);

  const vacatingSoon = useMemo(() => {
    return tableList
      .filter((table) => table.status === 'OCCUPIED' && !!table.estimatedFreeAt)
      .map((table) => {
        const freeAt = new Date(table.estimatedFreeAt as string).getTime();
        const minutes = Math.max(0, Math.round((freeAt - Date.now()) / 60000));
        return {
          tableNumber: table.tableNumber,
          minutes,
        };
      })
      .filter((item) => item.minutes <= 15)
      .sort((a, b) => a.minutes - b.minutes)
      .slice(0, 4);
  }, [tableList]);

  const kitchenLoadPct = Math.min(100, Math.round(activeQueueCount * 7 + calledEntries.length * 9));
  const kitchenLoadLabel = kitchenLoadPct > 75 ? 'High Load' : kitchenLoadPct > 45 ? 'Moderate' : 'Smooth';

  const getStatusBadgeClasses = (status: QueueEntry['status']) => {
    if (status === 'CALLED') return 'bg-amber-50 text-amber-700 border-amber-200';
    if (status === 'NEAR_BY') return 'bg-sky-50 text-sky-700 border-sky-200';
    return 'bg-neutral-100 text-neutral-700 border-neutral-200';
  };

  const getFeedDotClass = (tone: FeedTone) => {
    if (tone === 'danger') return 'bg-red-500';
    if (tone === 'warning') return 'bg-amber-500';
    if (tone === 'success') return 'bg-emerald-500';
    return 'bg-primary';
  };

  const getIntelligenceTags = (entry: QueueEntry) => {
    const tags: string[] = [];
    const special = (entry.specialRequests || '').toLowerCase();

    if (entry.is_vip) tags.push('VIP');
    if (entry.has_accessibility_needs) tags.push('Accessibility');
    if (special.includes('anniversary')) tags.push('Anniversary');
    if (special.includes('birthday')) tags.push('Birthday');
    if ((entry.fairnessScore || 0) >= 90) tags.push('High Fairness');

    if (tags.length === 0) tags.push('Standard');
    return tags.slice(0, 2);
  };

  if (isQueueLoading || isTablesLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-11 w-56" />
        </div>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {[...Array(4)].map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
          <Skeleton className="h-[560px] rounded-2xl" />
          <Skeleton className="h-[560px] rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-4xl font-black text-neutral-900 tracking-tight">Queue Intelligence</h1>
          <p className="text-neutral-500 font-medium mt-1">
            Manage real-time arrivals and optimize table turnover with AI insights.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
          <Button
            variant="outline"
            leftIcon={<Filter className="w-4 h-4" />}
            onClick={() => setShowFilters((prev) => !prev)}
          >
            Filters
          </Button>
          <Button
            leftIcon={<UserPlus className="w-4 h-4" />}
            onClick={() => setShowAddGuest(true)}
          >
            Add Walk-in
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-2xl border border-neutral-200 bg-white p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              {([
                { id: 'all', label: 'All Parties' },
                { id: 'WAITING', label: 'Waiting' },
                { id: 'NEAR_BY', label: 'Nearby' },
                { id: 'CALLED', label: 'Notified' },
              ] as Array<{ id: StatusFilter; label: string }>).map((filterItem) => (
                <button
                  key={filterItem.id}
                  onClick={() => setStatusFilter(filterItem.id)}
                  className={cn(
                    'h-9 px-3 rounded-lg text-sm font-semibold border transition-colors',
                    statusFilter === filterItem.id
                      ? 'bg-primary text-white border-primary'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:border-primary/40 hover:text-primary'
                  )}
                >
                  {filterItem.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="rounded-2xl border-neutral-200 shadow-soft">
          <CardContent className="p-5 space-y-1">
            <div className="flex items-center justify-between text-neutral-500 text-sm font-semibold">
              <span>Active Queue</span>
              <Users className="w-4 h-4" />
            </div>
            <p className="text-4xl font-black text-neutral-900 leading-none">{activeQueueCount}</p>
            <p className="text-xs text-neutral-500">{calledEntries.length} parties currently notified</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-neutral-200 shadow-soft">
          <CardContent className="p-5 space-y-1">
            <div className="flex items-center justify-between text-neutral-500 text-sm font-semibold">
              <span>Avg. Wait Time</span>
              <Clock3 className="w-4 h-4" />
            </div>
            <p className="text-4xl font-black text-neutral-900 leading-none">{avgWaitTime} min</p>
            <p className="text-xs text-neutral-500">AI predicted: {avgPredictedWait} min</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-neutral-200 shadow-soft">
          <CardContent className="p-5 space-y-1">
            <div className="flex items-center justify-between text-neutral-500 text-sm font-semibold">
              <span>Available Tables</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="text-4xl font-black text-neutral-900 leading-none">{availableTables.length}</p>
            <p className="text-xs text-neutral-500">{cleaningTables.length} cleaning in progress</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-neutral-200 shadow-soft">
          <CardContent className="p-5 space-y-1">
            <div className="flex items-center justify-between text-neutral-500 text-sm font-semibold">
              <span>Occupancy</span>
              <Activity className="w-4 h-4" />
            </div>
            <p className="text-4xl font-black text-neutral-900 leading-none">{occupancyPct}%</p>
            <p className="text-xs text-neutral-500">{occupiedTables.length}/{tableList.length || 0} tables in use</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <Card className="rounded-2xl border-neutral-200 shadow-soft overflow-hidden">
            <CardHeader className="px-5 py-4 border-b border-neutral-100 bg-white">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="text-2xl font-black text-neutral-900">Live Waiting List</CardTitle>
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchText}
                    onChange={(event) => setSearchText(event.target.value)}
                    placeholder="Search parties..."
                    className="h-10 w-full rounded-xl border border-neutral-200 bg-white pl-9 pr-3 text-sm font-medium text-neutral-700 outline-none transition-colors focus:border-primary"
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="hidden md:grid md:grid-cols-[120px_minmax(0,1.3fr)_160px_170px_120px] px-5 py-3 text-xs font-black uppercase tracking-[0.08em] text-neutral-500 border-b border-neutral-100">
                <span>Status</span>
                <span>Party Details</span>
                <span>Wait Time</span>
                <span>Intelligence</span>
                <span className="text-right">Actions</span>
              </div>

              {filteredQueue.length === 0 ? (
                <div className="py-20 text-center text-neutral-500">
                  <p className="font-semibold">No queue entries match your current search/filter.</p>
                </div>
              ) : (
                <div>
                  <AnimatePresence>
                    {filteredQueue.map((entry) => {
                      const guestName = getGuestName(entry);
                      const actualWait = getActualWaitMinutes(entry);
                      const estimatedWait = getEstimatedWaitMinutes(entry);
                      const waitRatio = Math.min(1, actualWait / Math.max(estimatedWait, 1));
                      const waitBarClass = actualWait > estimatedWait ? 'bg-red-500' : 'bg-primary';
                      const tags = getIntelligenceTags(entry);

                      return (
                        <motion.div
                          key={entry.id}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          className="grid gap-3 px-5 py-4 border-b border-neutral-100 hover:bg-neutral-50 md:grid-cols-[120px_minmax(0,1.3fr)_160px_170px_120px]"
                        >
                          <div className="flex items-center">
                            <span className={cn('inline-flex items-center justify-center rounded-full border px-3 py-1 text-xs font-bold', getStatusBadgeClasses(entry.status))}>
                              {getStatusLabel(entry.status)}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <p className="md:hidden text-[10px] font-black uppercase tracking-[0.08em] text-neutral-400 mb-1">Party Details</p>
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="h-10 w-10 rounded-full bg-neutral-200 text-neutral-700 text-xs font-black flex items-center justify-center flex-shrink-0">
                                {getGuestInitials(guestName)}
                              </div>
                              <div className="min-w-0">
                                <p className="text-base font-black text-neutral-900 leading-tight truncate">{guestName}</p>
                                <p className="text-sm font-medium text-neutral-500">Party of {entry.partySize}</p>
                              </div>
                            </div>
                          </div>

                          <div>
                            <p className="md:hidden text-[10px] font-black uppercase tracking-[0.08em] text-neutral-400 mb-1">Wait Time</p>
                            <div className="text-sm font-semibold text-neutral-700">{actualWait}m waited</div>
                            <div className="text-xs text-neutral-500">{estimatedWait}m est.</div>
                            <div className="mt-1.5 h-1.5 w-full rounded-full bg-neutral-200 overflow-hidden">
                              <div className={cn('h-full rounded-full', waitBarClass)} style={{ width: `${Math.round(waitRatio * 100)}%` }} />
                            </div>
                          </div>

                          <div>
                            <p className="md:hidden text-[10px] font-black uppercase tracking-[0.08em] text-neutral-400 mb-1">Intelligence</p>
                            <div className="flex flex-wrap gap-1">
                              {tags.map((tag) => (
                                <Badge key={`${entry.id}-${tag}`} variant="default" size="sm" className="text-[11px]">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center justify-start md:justify-end gap-1.5">
                            {entry.status === 'CALLED' ? (
                              <>
                                <Button size="sm" onClick={() => seatGuestMutation.mutate(entry)} isLoading={seatGuestMutation.isPending}>
                                  Seat
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    const shouldRemove = window.confirm('Mark this party as no-show?');
                                    if (shouldRemove) {
                                      removeFromQueueMutation.mutate(entry);
                                    }
                                  }}
                                  isLoading={removeFromQueueMutation.isPending}
                                >
                                  No-show
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button size="sm" variant="outline" onClick={() => notifyGuestMutation.mutate(entry)} isLoading={notifyGuestMutation.isPending}>
                                  Notify
                                </Button>
                                <Button size="sm" onClick={() => seatGuestMutation.mutate(entry)} isLoading={seatGuestMutation.isPending}>
                                  Seat
                                </Button>
                              </>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-neutral-200 shadow-soft overflow-hidden">
            <CardHeader className="px-5 py-4 border-b border-neutral-100 bg-white">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl font-black text-neutral-900">AI Fairness Recommendations</CardTitle>
              </div>
              <p className="text-sm text-neutral-500 mt-1">QueueDine suggests next actions to optimize queue fairness and retention.</p>
            </CardHeader>

            <CardContent className="p-4">
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                  <p className="text-xs font-black tracking-[0.08em] text-primary uppercase">Best Fit Next</p>
                  {bestFitNext ? (
                    <>
                      <p className="text-xl font-black text-neutral-900 mt-1">{getGuestName(bestFitNext)} ({bestFitNext.partySize} pax)</p>
                      <p className="text-sm text-neutral-600 mt-1">
                        Fairness score {(bestFitNext.fairnessScore || 88)}. Waited {getActualWaitMinutes(bestFitNext)}m with est. {getEstimatedWaitMinutes(bestFitNext)}m.
                      </p>
                      <Button size="sm" className="mt-3" onClick={() => seatGuestMutation.mutate(bestFitNext)}>
                        Seat Now
                      </Button>
                    </>
                  ) : (
                    <p className="text-sm text-neutral-500 mt-2">No waiting parties available for recommendation.</p>
                  )}
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                  <p className="text-xs font-black tracking-[0.08em] text-accent uppercase">Risk Mitigation</p>
                  {riskMitigation ? (
                    <>
                      <p className="text-xl font-black text-neutral-900 mt-1">{getGuestName(riskMitigation)} ({riskMitigation.partySize} pax)</p>
                      <p className="text-sm text-neutral-600 mt-1">
                        Party is at risk of leaving. {Math.min(98, 60 + Math.max(0, getActualWaitMinutes(riskMitigation) - getEstimatedWaitMinutes(riskMitigation)) * 4)}% churn likelihood in 5m.
                      </p>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="mt-3"
                        onClick={() => notifyGuestMutation.mutate(riskMitigation)}
                      >
                        Send Voucher
                      </Button>
                    </>
                  ) : (
                    <p className="text-sm text-neutral-500 mt-2">No high-risk parties detected.</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="rounded-2xl border-neutral-200 shadow-soft overflow-hidden">
            <CardHeader className="px-5 py-4 border-b border-neutral-100 bg-white">
              <CardTitle className="text-3xl font-black text-neutral-900">Live Feed</CardTitle>
              <p className="text-sm text-neutral-500 mt-1">Real-time floor and queue activity.</p>
            </CardHeader>

            <CardContent className="p-5">
              {activityFeed.length === 0 ? (
                <p className="text-sm text-neutral-500">No live events yet.</p>
              ) : (
                <div className="relative pl-5">
                  <div className="absolute left-[7px] top-0 bottom-0 w-px bg-neutral-200" />
                  <div className="space-y-4">
                    {activityFeed.map((item) => (
                      <div key={item.id} className="relative">
                        <div className={cn('absolute left-[-14px] top-1.5 h-2.5 w-2.5 rounded-full', getFeedDotClass(item.tone))} />
                        <p className="text-xs font-bold text-neutral-500">{formatClock(item.at)}</p>
                        <p className="text-base font-black text-neutral-900 leading-tight mt-0.5">{item.title}</p>
                        <p className="text-sm text-neutral-600 mt-0.5">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button className="mt-5 text-sm font-bold text-neutral-500 hover:text-primary transition-colors inline-flex items-center gap-1">
                View Full Activity Log <ArrowRight className="w-4 h-4" />
              </button>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-neutral-200 shadow-soft overflow-hidden">
            <div className="h-1 bg-primary" />
            <CardHeader className="px-5 py-4 border-b border-neutral-100 bg-white">
              <CardTitle className="text-3xl font-black text-neutral-900">Floor Readiness</CardTitle>
              <p className="text-sm text-neutral-500 mt-1">Predicted vacancies in the next 15m.</p>
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              <div className="rounded-2xl border border-neutral-200 p-3 bg-white">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-900 font-black text-lg flex items-center justify-center">
                    {availableTables.length}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-2xl font-black text-neutral-900 leading-none">Ready Now</p>
                    <p className="text-sm text-neutral-600 mt-0.5 truncate">
                      {availableTables.length > 0
                        ? `Tables ${availableTables.slice(0, 4).map((table) => table.tableNumber).join(', ')}`
                        : 'No tables ready at this moment'}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-neutral-400">Action Needed</span>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 p-3 bg-white">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-900 font-black text-lg flex items-center justify-center">
                    {vacatingSoon.length}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-2xl font-black text-neutral-900 leading-none">Vacating (Est 15m)</p>
                    <p className="text-sm text-neutral-600 mt-0.5 truncate">
                      {vacatingSoon.length > 0
                        ? vacatingSoon.map((item) => `Table ${item.tableNumber} (${item.minutes}m)`).join(', ')
                        : 'No predicted vacancies in the next 15m'}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-neutral-400">Monitoring</span>
                </div>
              </div>

              <div className="pt-2">
                <div className="flex items-center justify-between text-sm font-semibold text-neutral-600 mb-1">
                  <span>Kitchen Throughput</span>
                  <span>{kitchenLoadLabel}</span>
                </div>
                <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      kitchenLoadPct > 75 ? 'bg-red-500' : kitchenLoadPct > 45 ? 'bg-amber-500' : 'bg-emerald-500'
                    )}
                    style={{ width: `${kitchenLoadPct}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-neutral-500 italic">
                  Seating parties of 4+ might experience kitchen delays.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Modal isOpen={showAddGuest} onClose={() => setShowAddGuest(false)} title="Add Walk-in Party">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const trimmedName = newGuest.name.trim();
            const trimmedPhone = newGuest.phone.trim();

            if (!trimmedName) return;

            addToQueueMutation.mutate({
              name: trimmedName,
              phone: trimmedPhone.length > 0 ? trimmedPhone : undefined,
              partySize: newGuest.partySize,
            });
          }}
          className="space-y-5"
        >
          <Input
            label="Guest Name"
            value={newGuest.name}
            onChange={(event) => setNewGuest((prev) => ({ ...prev, name: event.target.value }))}
            placeholder="Enter guest name"
            required
          />

          <Input
            label="Phone"
            type="tel"
            value={newGuest.phone}
            onChange={(event) => setNewGuest((prev) => ({ ...prev, phone: event.target.value }))}
            placeholder="Optional"
          />

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
            <p className="text-xs font-black uppercase tracking-[0.08em] text-neutral-500 mb-3">Party Size</p>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setNewGuest((prev) => ({ ...prev, partySize: Math.max(1, prev.partySize - 1) }))}
                className="h-10 w-10 rounded-xl border border-neutral-200 bg-white text-xl font-bold text-neutral-700"
              >
                -
              </button>
              <span className="text-4xl font-black text-neutral-900 leading-none">{newGuest.partySize}</span>
              <button
                type="button"
                onClick={() => setNewGuest((prev) => ({ ...prev, partySize: prev.partySize + 1 }))}
                className="h-10 w-10 rounded-xl border border-neutral-200 bg-white text-xl font-bold text-neutral-700"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <Button type="button" variant="outline" fullWidth onClick={() => setShowAddGuest(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth isLoading={addToQueueMutation.isPending}>
              Add Walk-in
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
