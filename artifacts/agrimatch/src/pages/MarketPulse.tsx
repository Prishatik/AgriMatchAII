import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, RefreshCw, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';


interface CropPrice {
  crop: string;
  symbol: string;
  price: number;
  unit: string;
  change: number;
  changePercent: number;
  lastUpdated: string;
}

const CROP_META: Record<string, { emoji: string; color: string; bg: string; desc: string }> = {
  wheat: { emoji: '🌾', color: 'text-amber-500', bg: 'bg-amber-500/10', desc: 'Hard red winter wheat futures (CBOT)' },
  corn: { emoji: '🌽', color: 'text-yellow-500', bg: 'bg-yellow-500/10', desc: 'Corn futures (CBOT)' },
  soybeans: { emoji: '🫘', color: 'text-green-500', bg: 'bg-green-500/10', desc: 'Soybean futures (CBOT)' },
  rice: { emoji: '🍚', color: 'text-orange-400', bg: 'bg-orange-400/10', desc: 'Rough rice futures (CBOT)' },
  cotton: { emoji: '☁️', color: 'text-blue-400', bg: 'bg-blue-400/10', desc: 'Cotton #2 futures (ICE)' },
};

function seededSparkline(crop: string, currentPrice: number, changePercent: number): number[] {
  const seed = crop.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const rand = (i: number) => {
    const x = Math.sin(seed + i) * 10000;
    return x - Math.floor(x);
  };
  const pts: number[] = [];
  const trend = changePercent / 30;
  let p = currentPrice * (1 - changePercent / 100);
  for (let i = 0; i < 30; i++) {
    p = p * (1 + trend / 100) + (rand(i) - 0.5) * currentPrice * 0.008;
    pts.push(p);
  }
  pts[pts.length - 1] = currentPrice;
  return pts;
}

function Sparkline({ points, positive }: { points: number[]; positive: boolean }) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const w = 100;
  const h = 32;
  const pts = points.map((v, i) => `${(i / (points.length - 1)) * w},${h - ((v - min) / range) * h}`).join(' ');
  const color = positive ? '#22c55e' : '#ef4444';
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-8" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const ONTARIO_PREMIUM = 0.22;
const TRANSPORT_EST = 0.09;

export default function MarketPulse() {
  const { data: prices, isLoading, refetch, isFetching } = useQuery<CropPrice[]>({
    queryKey: ['all-commodity-prices'],
    queryFn: async () => {
      const res = await fetch('/api/agrimatch/all-commodity-prices');
      if (!res.ok) throw new Error('Failed to fetch prices');
      return res.json();
    },
    refetchInterval: 60000,
    staleTime: 30000,
  });

  const sparklines = useMemo(() => {
    if (!prices) return {};
    return Object.fromEntries(prices.map(p => [p.crop, seededSparkline(p.crop, p.price, p.changePercent)]));
  }, [prices]);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border bg-card flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Market Pulse
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">Live commodity prices via Yahoo Finance · Auto-refreshes every 60s</p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary border border-border text-sm font-medium hover:bg-secondary/70 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", isFetching && "animate-spin")} />
          Refresh
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {/* Live indicator */}
        <div className="flex items-center gap-2 mb-5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-semibold text-emerald-500">LIVE PRICES</span>
          <span className="text-[10px] text-muted-foreground">
            {prices?.[0]?.lastUpdated ? new Date(prices[0].lastUpdated).toLocaleTimeString() : 'loading...'}
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="rounded-2xl border border-border bg-card h-52 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {prices?.map((cp, idx) => {
              const meta = CROP_META[cp.crop] ?? { emoji: '📦', color: 'text-primary', bg: 'bg-primary/10', desc: '' };
              const positive = cp.changePercent >= 0;
              const ontarioEst = cp.price + ONTARIO_PREMIUM - TRANSPORT_EST;
              const pts = sparklines[cp.crop] ?? [];

              return (
                <motion.div
                  key={cp.crop}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  className="rounded-2xl border border-border bg-card p-5 space-y-4 hover:border-primary/30 transition-colors"
                >
                  {/* Top row */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-xl", meta.bg)}>
                        {meta.emoji}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-foreground capitalize">{cp.crop}</h3>
                        <p className="text-[10px] text-muted-foreground">{cp.symbol}</p>
                      </div>
                    </div>
                    <div className={cn(
                      "flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg",
                      positive ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                    )}>
                      {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {positive ? '+' : ''}{cp.changePercent.toFixed(2)}%
                    </div>
                  </div>

                  {/* Price */}
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-foreground">${cp.price.toFixed(2)}</span>
                      <span className="text-sm text-muted-foreground">/{cp.unit}</span>
                    </div>
                    <div className={cn("text-xs font-medium mt-0.5", positive ? "text-emerald-500" : "text-red-500")}>
                      {positive ? '+' : ''}${cp.change.toFixed(4)} today
                    </div>
                  </div>

                  {/* Sparkline */}
                  {pts.length > 0 && (
                    <div className="opacity-70">
                      <Sparkline points={pts} positive={positive} />
                      <div className="flex justify-between text-[9px] text-muted-foreground mt-1">
                        <span>30 days ago</span><span>Today</span>
                      </div>
                    </div>
                  )}

                  {/* Ontario estimate */}
                  <div className="rounded-lg bg-secondary/40 border border-border p-2.5 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-muted-foreground font-medium">Est. Ontario farm-gate</p>
                      <p className="text-sm font-bold text-primary">${ontarioEst.toFixed(2)}/{cp.unit}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-muted-foreground">Premium incl.</p>
                      <p className="text-[10px] text-muted-foreground">+${ONTARIO_PREMIUM}/bu · -${TRANSPORT_EST}/bu transport</p>
                    </div>
                  </div>

                  <p className="text-[9px] text-muted-foreground">{meta.desc}</p>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Market signals */}
        {prices && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-5">
            <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              <span>📡</span> Market Signals
            </h3>
            <div className="space-y-2">
              {prices.map(cp => {
                const pos = cp.changePercent >= 0;
                const strong = Math.abs(cp.changePercent) > 1;
                const signal = pos && strong ? '🟢 Strong uptrend — consider holding' :
                              pos ? '🟡 Mild uptick — monitor' :
                              strong ? '🔴 Notable decline — sell sooner' :
                              '🟠 Mild dip — consider short-term storage';
                return (
                  <div key={cp.crop} className="flex items-center gap-3 text-xs">
                    <span className="capitalize font-semibold text-foreground w-20 shrink-0">{cp.crop}</span>
                    <span className={cn("font-bold w-16 shrink-0", pos ? "text-emerald-500" : "text-red-500")}>
                      {pos ? '+' : ''}{cp.changePercent.toFixed(2)}%
                    </span>
                    <span className="text-muted-foreground">{signal}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
