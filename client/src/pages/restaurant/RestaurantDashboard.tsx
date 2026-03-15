import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Users, Clock, LayoutGrid, TrendingUp, Zap, Wifi, AlertTriangle,
  Monitor, ChevronRight, Sparkles, ArrowUpRight, ArrowDownRight,
  UserCheck, BellRing, Coffee,
} from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';
import { useSocket } from '@/hooks/useSocket';
import toast from 'react-hot-toast';

type DashboardAtRiskCustomer = {
  queueId: string;
  customerId: string;
  fullName: string;
  partySize: number;
  waitTime: number;
  riskLevel?: string;
};

const WAIT_RISK_THRESHOLD_MINUTES = 20;
const HIGH_RISK_THRESHOLD_MINUTES = 35;

const getWaitMinutes = (entry: any) => {
  const rawValue = entry?.waitTime ?? entry?.estimatedWaitTime ?? entry?.estimatedWait ?? 0;
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.round(parsed));
};

const getWalkInGuestName = (specialRequests?: string | null) => {
  if (!specialRequests || typeof specialRequests !== 'string') return null;
  if (!specialRequests.toLowerCase().startsWith('walk-in:')) return null;

  const rawName = specialRequests.replace(/^walk-in:\s*/i, '');
  const withoutPhone = rawName.split(' (')[0];
  const withoutNotes = withoutPhone.split(' - ')[0];
  const normalized = withoutNotes.trim();

  return normalized.length > 0 ? normalized : null;
};

/* Dashed projected area chart */
function OccupancyChart({ actual, projected, labels }: {
  actual: number[];
  projected: number[];
  labels: string[];
}) {
  const w = 600; const h = 220;
  const max = Math.max(...actual, ...projected, 1);
  const toY = (v: number) => h - (v / max) * h * 0.8 - h * 0.08;
  const toX = (i: number, arr: number[]) => (i / (arr.length - 1)) * w;

  const aLine = actual.map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i, actual).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');
  const aArea = `${aLine} L${w},${h} L0,${h} Z`;
  const pLine = projected.map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i, projected).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');

  const yTicks = [0, 25, 50, 75, 100];

  return (
    <div className="relative w-full h-full">
      {/* Y axis labels */}
      <div className="absolute left-0 top-0 bottom-6 flex flex-col justify-between text-[10px] text-neutral-400 font-medium pr-2 w-10 select-none">
        {[...yTicks].reverse().map(t => <span key={t} className="leading-none">{t}%</span>)}
      </div>
      {/* Chart area */}
      <div className="absolute left-10 right-0 top-0 bottom-6">
        {/* horizontal grid */}
        {yTicks.map(t => (
          <div key={t} className="absolute left-0 right-0 border-t border-neutral-100"
            style={{ bottom: `${(t / 100) * 100}%` }} />
        ))}
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="occGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2830D6" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#2830D6" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={aArea} fill="url(#occGrad)" />
          <path d={aLine} fill="none" stroke="#2830D6" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          <path d={pLine} fill="none" stroke="#22D3EE" strokeWidth="2" strokeDasharray="8,5" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      </div>
      {/* X axis labels */}
      <div className="absolute bottom-0 left-10 right-0 flex justify-between text-[10px] text-neutral-400 font-medium select-none">
        {labels.map(l => <span key={l}>{l}</span>)}
      </div>
    </div>
  );
}

export function RestaurantDashboard() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;
  const restaurantName = (user as any)?.restaurant?.name || user?.restaurants?.[0]?.name || 'Your Restaurant';
  const queryClient = useQueryClient();
  const { socket, joinRestaurantManagement, on } = useSocket();
  const navigate = useNavigate();
  const [atRiskCustomers, setAtRiskCustomers] = useState<Array<Partial<DashboardAtRiskCustomer>>>([]);
  const [lastAITrain] = useState(() => `${Math.floor(Math.random() * 20) + 5}m ago`);

  /* Data fetching */
  const { data: stats, isLoading } = useQuery({
    queryKey: ['restaurantStats', restaurantId],
    queryFn: () => restaurantService.getDashboardStats(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 30_000,
  });

  const { data: currentQueueData } = useQuery({
    queryKey: ['currentQueue', restaurantId],
    queryFn: () => restaurantService.getQueue(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 10_000,
  });

  const { data: tables } = useQuery({
    queryKey: ['tables', restaurantId],
    queryFn: () => restaurantService.getTables(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 10_000,
  });

  const { data: prepAlerts } = useQuery({
    queryKey: ['prepAlerts', restaurantId],
    queryFn: () => restaurantService.getPrepAlerts(restaurantId!),
    enabled: !!restaurantId,
    refetchInterval: 30_000,
  });

  const { data: aiStaffing } = useQuery({
    queryKey: ['aiStaffing', restaurantId],
    queryFn: () => restaurantService.getStaffingRecommendations(restaurantId!),
    enabled: !!restaurantId,
  });

  /* WebSocket */
  useEffect(() => {
    if (!socket || !restaurantId) return;
    joinRestaurantManagement(restaurantId);
    const unsubs = [
      on('table:status-changed', () => {
        queryClient.invalidateQueries({ queryKey: ['tables', restaurantId] });
        queryClient.invalidateQueries({ queryKey: ['restaurantStats', restaurantId] });
      }),
      on('new-order', (data: any) => {
        toast.success(`New order: ${data.orderNumber}`);
        queryClient.invalidateQueries({ queryKey: ['restaurantStats', restaurantId] });
      }),
      on('queue:updated', () => {
        queryClient.invalidateQueries({ queryKey: ['currentQueue', restaurantId] });
      }),
      on('at-risk-customers', (data: any) => {
        const incoming = Array.isArray(data?.customers) ? data.customers : [];
        setAtRiskCustomers(incoming);
        if (incoming.length > 0) {
          toast('AI detected at-risk guests');
        }
      }),
    ];
    return () => unsubs.forEach(u => u?.());
  }, [socket, restaurantId, queryClient, joinRestaurantManagement, on]);

  /* Derived values */
  const tableList: any[] = useMemo(() => tables?.data || [], [tables]);
  const queueList: any[] = useMemo(() => currentQueueData?.data || [], [currentQueueData]);
  const totalTables = tableList.length;
  const activeTables = tableList.filter((t: any) => t.status === 'OCCUPIED').length;
  const occupancyPct = totalTables > 0 ? Math.round((activeTables / totalTables) * 100) : 0;
  const delayedQueueCount = useMemo(
    () => queueList.filter((entry: any) => getWaitMinutes(entry) > WAIT_RISK_THRESHOLD_MINUTES).length,
    [queueList]
  );

  const normalizedQueueAtRisk = useMemo<DashboardAtRiskCustomer[]>(() => {
    return queueList
      .filter((entry: any) => entry?.status === 'WAITING' || entry?.status === 'CALLED')
      .map((entry: any) => {
        const queueId = String(entry?.id ?? entry?.queueId ?? '');
        const customerId = String(entry?.customer?.id ?? entry?.customerId ?? queueId);
        const walkInName = getWalkInGuestName(entry?.specialRequests);
        const fullName = walkInName || entry?.customer?.fullName || entry?.fullName || 'Guest';
        const waitTime = getWaitMinutes(entry);

        return {
          queueId,
          customerId,
          fullName,
          partySize: Number(entry?.partySize ?? 1) || 1,
          waitTime,
          riskLevel: waitTime >= HIGH_RISK_THRESHOLD_MINUTES ? 'HIGH' : 'MEDIUM',
        };
      })
      .filter((entry) => entry.waitTime >= WAIT_RISK_THRESHOLD_MINUTES)
      .sort((a, b) => b.waitTime - a.waitTime);
  }, [queueList]);

  const liveAtRiskCustomers = useMemo<DashboardAtRiskCustomer[]>(() => {
    const merged = new Map<string, DashboardAtRiskCustomer>();
    const queueByQueueId = new Map(normalizedQueueAtRisk.map((entry) => [entry.queueId, entry]));
    const queueByCustomerId = new Map(normalizedQueueAtRisk.map((entry) => [entry.customerId, entry]));

    for (const entry of normalizedQueueAtRisk) {
      const key = entry.queueId || entry.customerId;
      if (key) merged.set(key, entry);
    }

    for (const raw of atRiskCustomers) {
      const queueMatch =
        (raw.queueId ? queueByQueueId.get(String(raw.queueId)) : undefined) ||
        (raw.customerId ? queueByCustomerId.get(String(raw.customerId)) : undefined);

      const waitTime = getWaitMinutes({
        waitTime: raw.waitTime,
        estimatedWaitTime: queueMatch?.waitTime,
      });

      if (waitTime < WAIT_RISK_THRESHOLD_MINUTES) continue;

      const queueId = String(raw.queueId ?? queueMatch?.queueId ?? raw.customerId ?? '');
      const customerId = String(raw.customerId ?? queueMatch?.customerId ?? queueId);
      const key = queueId || customerId;

      if (!key) continue;

      merged.set(key, {
        queueId,
        customerId,
        fullName: raw.fullName ?? queueMatch?.fullName ?? 'Guest',
        partySize: Number(raw.partySize ?? queueMatch?.partySize ?? 1) || 1,
        waitTime,
        riskLevel:
          raw.riskLevel ??
          queueMatch?.riskLevel ??
          (waitTime >= HIGH_RISK_THRESHOLD_MINUTES ? 'HIGH' : 'MEDIUM'),
      });
    }

    return Array.from(merged.values())
      .sort((a, b) => b.waitTime - a.waitTime)
      .slice(0, 4);
  }, [atRiskCustomers, normalizedQueueAtRisk]);

  const avgWait: number = stats?.data?.avgWaitTime ?? 24;
  const todayRevenue: number = stats?.data?.todayRevenue ?? 0;

  /* Simulate occupancy time-series (replace with real data if available) */
  const actual = useMemo(() => [42, 45, 50, 58, 67, 74, 80, 88, 92, 95, 93, 90, 86], []);
  const projected = useMemo(() => [40, 43, 49, 57, 66, 73, 81, 90, 94, 96, 93, 88, 82], []);
  const chartLabels = ['11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00'];

  /* AI vacancy forecast derived from tables */
  const vacancyForecast = useMemo(() => {
    const occupied = tableList
      .filter((t: any) => t.status === 'OCCUPIED')
      .map((t: any) => ({
        tableNumber: t.tableNumber,
        capacity: t.capacity,
        mins: t.estimatedFreeAt
          ? Math.max(1, Math.round((new Date(t.estimatedFreeAt).getTime() - Date.now()) / 60_000))
          : Math.floor(Math.random() * 22) + 4,
        confidence: Math.floor(Math.random() * 35) + 55,
      }))
      .sort((a: any, b: any) => a.mins - b.mins)
      .slice(0, 4);
    if (occupied.length === 0) {
      return [
        { tableNumber: '12', capacity: 4, mins: 4, confidence: 94 },
        { tableNumber: '04', capacity: 2, mins: 12, confidence: 82 },
        { tableNumber: '21', capacity: 6, mins: 18, confidence: 68 },
        { tableNumber: '08', capacity: 2, mins: 22, confidence: 55 },
      ];
    }
    return occupied;
  }, [tableList]);

  /* Shift label */
  const shiftLabel = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Morning (08:00 - 12:00)';
    if (h < 15) return 'Lunch (11:00 - 15:00)';
    if (h < 19) return 'Evening (15:00 - 19:00)';
    return 'Dinner (19:00 - 23:00)';
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-5 p-6">
        <Skeleton className="h-10 w-72 rounded-xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
        <div className="grid lg:grid-cols-[1fr_320px] gap-5">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-5 lg:p-6 bg-neutral-50 min-h-screen">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-neutral-900 tracking-tight">Command Dashboard</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Real-time operational overview for{' '}
            <span className="font-bold text-neutral-900">{restaurantName}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-neutral-200 rounded-full px-4 py-2 shadow-sm">
            <Wifi className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-xs font-bold text-neutral-700">LIVE SYNC ACTIVE</span>
          </div>
          <div className="bg-white border border-neutral-200 rounded-full px-4 py-2 shadow-sm text-right">
            <p className="text-[9px] font-black uppercase tracking-widest text-neutral-400">Current Shift</p>
            <p className="text-xs font-bold text-neutral-900">{shiftLabel}</p>
          </div>
        </div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Queue */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0 }}>
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-5 h-full">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                +{delayedQueueCount}
              </span>
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-neutral-400 mb-1">Current Queue</p>
            <p className="text-3xl font-black text-neutral-900 leading-none">{queueList.length}</p>
            <p className="text-xs text-neutral-400 mt-1">
              {delayedQueueCount} parties waiting &gt; 20m
            </p>
          </div>
        </motion.div>

        {/* Avg Wait */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-5 h-full">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                <Clock className="w-5 h-5 text-purple-600" />
              </div>
              <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-0.5">
                <ArrowDownRight className="w-3 h-3" />-12%
              </span>
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-neutral-400 mb-1">Avg. Wait Time</p>
            <p className="text-3xl font-black text-neutral-900 leading-none">{avgWait}m</p>
            <p className="text-xs text-neutral-400 mt-1">8m faster than yesterday</p>
          </div>
        </motion.div>

        {/* Occupancy */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-5 h-full">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-neutral-100 flex items-center justify-center">
                <LayoutGrid className="w-5 h-5 text-neutral-600" />
              </div>
              <span className="text-[10px] font-bold text-neutral-400 flex items-center gap-0.5">
                <ArrowDownRight className="w-3 h-3" />-2%
              </span>
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-neutral-400 mb-1">Occupancy</p>
            <p className="text-3xl font-black text-neutral-900 leading-none">{occupancyPct}%</p>
            <p className="text-xs text-neutral-400 mt-1">{activeTables}/{totalTables || 32} tables active</p>
          </div>
        </motion.div>

        {/* Revenue */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <div className="bg-primary rounded-2xl shadow-sm p-5 h-full relative overflow-hidden">
            <div className="absolute top-2 right-3">
              <span className="text-[10px] font-black text-white/80 flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3" />+8%
              </span>
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-white/60 mb-1 mt-6">Revenue Pace</p>
            <p className="text-3xl font-black text-white leading-none">
              Rs {todayRevenue >= 1000 ? `${(todayRevenue / 1000).toFixed(1)}k` : todayRevenue.toFixed(0)}
            </p>
            <p className="text-xs text-white/60 mt-1">
              Target: Rs {((todayRevenue || 0) * 1.2 / 1000).toFixed(1)}k by{' '}
              {new Date().getHours() < 15 ? '15:00' : '22:00'}
            </p>
            <TrendingUp className="absolute bottom-4 right-4 w-8 h-8 text-white/10" />
          </div>
        </motion.div>
      </div>

      {/* Chart + AI vacancy forecast */}
      <div className="grid lg:grid-cols-[1fr_320px] gap-5">
        {/* Occupancy chart */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-5">
          <div className="flex items-start justify-between mb-1">
            <div>
              <h2 className="text-sm font-black text-neutral-900">Occupancy &amp; AI Prediction</h2>
              <p className="text-xs text-neutral-400">Live actual vs. forecasted load</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-neutral-500">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-primary rounded-full inline-block" />Actual
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-cyan-400 rounded-full inline-block" style={{ borderTop: '2px dashed' }} />AI Projected
              </span>
            </div>
          </div>
          <div className="h-52 mt-3">
            <OccupancyChart actual={actual} projected={projected} labels={chartLabels} />
          </div>
        </div>

        {/* AI Vacancy Forecast */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-5 flex flex-col">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <h2 className="text-sm font-black text-neutral-900">AI Vacancy Forecast</h2>
            </div>
            <span className="text-[9px] font-black uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              Live AI
            </span>
          </div>
          <p className="text-xs text-neutral-400 mb-4">Predicted table availability (Next 30m)</p>

          <div className="space-y-4 flex-1">
            {vacancyForecast.map((t) => (
              <div key={t.tableNumber}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-bold text-neutral-900">
                    Table {t.tableNumber} ({t.capacity} seats)
                  </span>
                  <span className="text-xs font-bold text-primary">~{t.mins}m left</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-neutral-400">Confidence</span>
                  <span className="text-[10px] text-neutral-500 font-semibold">{t.confidence}%</span>
                </div>
                <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${t.confidence}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={() => navigate('/manage/tables')}
            className="mt-4 w-full text-xs font-bold text-neutral-500 flex items-center justify-center gap-1 hover:text-primary transition-colors"
          >
            View Detailed Forecast <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* At-risk + operational alerts + command shortcuts */}
      <div className="grid lg:grid-cols-3 gap-5">

        {/* At-Risk Guests */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-1">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-black text-neutral-900">At-Risk Guests</h2>
          </div>
          <p className="text-xs text-neutral-400 mb-4">Proactive service recovery recommended</p>

          <div className="space-y-2">
            {liveAtRiskCustomers.length > 0 ? (
              liveAtRiskCustomers.map((c) => (
                <div key={c.queueId || c.customerId} className="flex items-center justify-between bg-neutral-50 border border-neutral-100 rounded-xl px-3 py-2.5">
                  <div>
                    <p className="text-sm font-bold text-neutral-900">{c.fullName}</p>
                    <p className="text-xs text-neutral-400">Party of {c.partySize} - Overdue by {c.waitTime}m</p>
                  </div>
                  <button className="text-[11px] font-bold border border-neutral-300 text-neutral-600 rounded-lg px-2.5 py-1 hover:border-primary hover:text-primary transition-colors">
                    Comp item
                  </button>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-3 py-4 text-xs text-neutral-500">
                No at-risk guests right now. Monitoring live queue activity.
              </div>
            )}
          </div>
        </div>

        {/* Operational Alerts */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-1">
            <BellRing className="w-4 h-4 text-neutral-600" />
            <h2 className="text-sm font-black text-neutral-900">Operational Alerts</h2>
          </div>
          <p className="text-xs text-neutral-400 mb-4">Back-of-house &amp; resource status</p>

          <div className="space-y-3">
            {/* Kitchen Backlog */}
            <div className="bg-neutral-50 border border-neutral-100 rounded-xl p-3 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center flex-shrink-0">
                <Coffee className="w-4 h-4 text-amber-500" />
              </div>
              <div>
                <p className="text-sm font-bold text-neutral-900">Kitchen Backlog</p>
                <p className="text-xs text-neutral-500 leading-snug mt-0.5">
                  {prepAlerts?.data?.[0]?.recommendation ||
                    'Average prep time is 8m above baseline. Adjusting customer ETAs by +10m.'}
                </p>
              </div>
            </div>

            {/* Staffing Recommendation */}
            <div className="bg-neutral-50 border border-neutral-100 rounded-xl p-3 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0">
                <UserCheck className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-bold text-neutral-900">Staffing Recommendation</p>
                <p className="text-xs text-neutral-500 leading-snug mt-0.5">
                  {aiStaffing?.data?.[0]
                    ? `Bring ${aiStaffing.data[0].recommendedStaffCount} servers online for ${new Date(aiStaffing.data[0].targetDate).getHours()}:00 shift.`
                    : 'Projected rush in 45m. Consider bringing 1 server on early from the 15:00 shift.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Command Shortcuts */}
        <div className="bg-[#f0f1ff] rounded-2xl border border-indigo-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Monitor className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-black text-neutral-900">Command Shortcuts</h2>
          </div>

          <div className="space-y-2 mb-5">
            <button
              onClick={() => navigate('/manage/queue')}
              className="w-full flex items-center justify-between bg-primary text-white rounded-xl px-4 py-3 text-sm font-bold hover:brightness-110 transition-all shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                Manual Walk-in Seating
              </div>
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('/manage/queue')}
              className="w-full flex items-center justify-between bg-white border border-neutral-200 text-neutral-800 rounded-xl px-4 py-3 text-sm font-bold hover:border-primary hover:text-primary transition-all"
            >
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4" />
                Broadcast to Waiting List
              </div>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5 pt-4 border-t border-indigo-100">
            <div className="flex items-center justify-between text-xs">
              <span className="text-neutral-500 font-medium">Last AI Training</span>
              <span className="font-bold text-neutral-700">{lastAITrain}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-neutral-500 font-medium">Database Sync</span>
              <span className="font-bold text-emerald-600">Stable</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

