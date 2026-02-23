import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  TrendingUp,
  Zap,
  Brain,
  Target,
  Activity,
  AlertTriangle,
  Star,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Skeleton, Button, Badge } from '@/components/ui';
import { restaurantService } from '@/services/restaurantService';
import { useAuthStore } from '@/store/authStore';

export function AnalyticsPage() {
  const user = useAuthStore((state) => state.user);
  const restaurantId = user?.restaurantId;

  const { data: stats, isLoading } = useQuery({
    queryKey: ['restaurantStats', restaurantId],
    queryFn: () => restaurantService.getDashboardStats(restaurantId!),
    enabled: !!restaurantId,
  });


  const aiMetrics = [
    {
      title: 'AI Prediction Accuracy',
      value: '94.2%',
      change: '+2.1%',
      icon: Target,
      color: 'bg-emerald-500/10 text-emerald-500',
    },
    {
      title: 'Avg RMSE (Error)',
      value: '3.4m',
      change: '-0.5m',
      icon: Activity,
      color: 'bg-primary/10 text-primary',
    },
    {
      title: 'Claude 3.5 Hits',
      value: '1.2k',
      change: '+15%',
      icon: Brain,
      color: 'bg-indigo-500/10 text-indigo-500',
    },
    {
      title: 'Erlang-C Fallbacks',
      value: '24',
      change: '-12%',
      icon: Zap,
      color: 'bg-amber-500/10 text-amber-500',
    },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-32">
      {/* AI Dashboard Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Brain className="w-6 h-6 text-primary" />
            <h1 className="text-3xl font-black text-neutral-900 tracking-tight">
              AI Performance Engine
            </h1>
          </div>
          <p className="text-neutral-500 font-medium">Monitoring QueueDine Intelligence v2.0</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-xl border-neutral-200">Export Report</Button>
          <Button className="rounded-xl shadow-lg shadow-primary/20 bg-neutral-900">Retrain Model</Button>
        </div>
      </div>

      {/* Modern AI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {aiMetrics.map((metric, index) => (
          <motion.div
            key={metric.title}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="border-none shadow-sm hover:shadow-xl transition-all cursor-default group">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className={`p-3 rounded-2xl ${metric.color} group-hover:scale-110 transition-transform`}>
                    <metric.icon className="w-6 h-6" />
                  </div>
                  <Badge variant="success" className="bg-emerald-50 text-emerald-600 font-black text-[10px] uppercase">
                    {metric.change}
                  </Badge>
                </div>
                <div>
                  <p className="text-3xl font-black text-neutral-900 mb-1">{metric.value}</p>
                  <p className="text-xs font-bold text-neutral-400 uppercase tracking-widest">{metric.title}</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Real-time Accuracy Graph Placeholder */}
        <Card className="lg:col-span-8 border-none shadow-xl rounded-3xl overflow-hidden min-h-[400px]">
          <CardHeader className="bg-neutral-50 border-b border-neutral-100 p-6 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-xl font-bold flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-500" />
                Accuracy Trends
              </CardTitle>
              <p className="text-xs text-neutral-400 font-medium mt-1">Live AI vs Actual tracking for the last 24h</p>
            </div>
            <div className="flex bg-white rounded-lg p-1 border border-neutral-200">
              <button className="px-3 py-1 text-xs font-black bg-neutral-900 text-white rounded-md">24H</button>
              <button className="px-3 py-1 text-xs font-black text-neutral-400 hover:bg-neutral-50 rounded-md">7D</button>
            </div>
          </CardHeader>
          <CardContent className="p-8 flex items-center justify-center min-h-[300px]">
            {/* Visual representation of a chart (CSS only) */}
            <div className="w-full h-48 flex items-end gap-2">
              {[45, 60, 45, 75, 55, 90, 80, 70, 85, 95, 80, 92].map((h, i) => (
                <motion.div
                  key={i}
                  initial={{ height: 0 }}
                  animate={{ height: `${h}%` }}
                  className={`flex-1 rounded-t-lg transition-colors ${i === 11 ? 'bg-primary shadow-[0_0_20px_rgba(var(--primary-rgb),0.3)]' : 'bg-neutral-100 group-hover:bg-neutral-200'}`}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* AI Insight Sidebar */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="border-none shadow-xl rounded-3xl overflow-hidden bg-primary/5 border border-primary/10">
            <CardHeader className="p-6">
              <CardTitle className="text-lg font-bold flex items-center gap-2 text-primary">
                <Star className="w-5 h-5" />
                Smart Recommendation
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 pt-0">
              <p className="text-sm font-medium text-neutral-600 mb-6">
                AI detected <strong>high variability</strong> in dessert stage cleaning times. Adding 2mins buffer to estimations for dinner peak.
              </p>
              <Button className="w-full bg-primary text-white rounded-xl shadow-lg shadow-primary/20">Apply Adjustment</Button>
            </CardContent>
          </Card>

          <Card className="border-none shadow-xl rounded-3xl overflow-hidden">
            <CardHeader className="p-6 border-b border-neutral-100">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                Error Hotspots
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-neutral-50">
                {[
                  { label: 'Party Size 6+', err: '±8.5m', color: 'text-red-500' },
                  { label: 'Walk-ins Peak', err: '±4.2m', color: 'text-amber-500' },
                  { label: 'Table T12', err: '±1.2m', color: 'text-emerald-500' }
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-4 hover:bg-neutral-50 transition-colors">
                    <span className="text-sm font-bold text-neutral-900">{item.label}</span>
                    <span className={`text-sm font-black ${item.color}`}>{item.err}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Simulation Control Block */}
      <Card className="border-none shadow-xl rounded-3xl overflow-hidden">
        <CardHeader className="p-6 border-b border-neutral-100">
          <CardTitle className="text-xl font-bold">Predictive Simulation</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid md:grid-cols-3 gap-8">
            <div className="space-y-4">
              <label className="text-xs font-black text-neutral-400 uppercase tracking-widest">Inflow Modifier</label>
              <div className="flex items-center gap-4">
                <input type="range" className="flex-1 accent-primary" />
                <span className="font-black text-xl">+15%</span>
              </div>
            </div>
            <div className="space-y-4 text-center">
              <p className="text-neutral-500 text-sm font-medium">Predicted Queue Length in 1Hr</p>
              <p className="text-4xl font-black text-neutral-900">22 Guests</p>
            </div>
            <div className="flex items-center justify-end">
              <Button size="lg" className="rounded-2xl px-8 h-14 font-bold">Run AI Scenario</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
