import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, TrendingUp, TrendingDown, Minus, Calendar, Zap, Loader2, ChevronRight, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CropPrice {
  crop: string;
  price: number;
  unit: string;
  change: number;
  changePercent: number;
  emoji?: string;
  description?: string;
}

const CROP_META: Record<string, {
  emoji: string; displayName: string; defaultYield: number;
  peakMonths: number[]; peakLabel: string; peakReason: string; ontarioRelevant: boolean;
  color: string; gradientFrom: string; gradientTo: string;
}> = {
  wheat:        { emoji: '🌾', displayName: 'Wheat',        defaultYield: 75,  peakMonths: [7,8,2,3],    peakLabel: 'Jul–Aug & Feb–Mar', peakReason: 'Northern Hemisphere supply tightness post-harvest and winter demand', ontarioRelevant: true,  color: 'text-amber-600',   gradientFrom: 'from-amber-500',   gradientTo: 'to-yellow-400'  },
  corn:         { emoji: '🌽', displayName: 'Corn',         defaultYield: 170, peakMonths: [3,4,5],       peakLabel: 'Mar–May',           peakReason: 'Spring ethanol demand and livestock feed buying season',             ontarioRelevant: true,  color: 'text-yellow-600',  gradientFrom: 'from-yellow-500',  gradientTo: 'to-amber-400'   },
  soybeans:     { emoji: '🫘', displayName: 'Soybeans',     defaultYield: 48,  peakMonths: [1,2,10,11],   peakLabel: 'Jan–Feb & Oct',     peakReason: 'South American crop concerns and Asian import surge',               ontarioRelevant: true,  color: 'text-green-600',   gradientFrom: 'from-green-500',   gradientTo: 'to-emerald-400' },
  oats:         { emoji: '🌿', displayName: 'Oats',         defaultYield: 95,  peakMonths: [1,2,3],       peakLabel: 'Jan–Mar',           peakReason: 'Winter feed demand and milling supply contracts',                    ontarioRelevant: true,  color: 'text-teal-600',    gradientFrom: 'from-teal-500',    gradientTo: 'to-cyan-400'    },
  canola:       { emoji: '🌼', displayName: 'Canola',       defaultYield: 42,  peakMonths: [7,8,9],       peakLabel: 'Jul–Sep',           peakReason: 'New crop demand from canola crushing facilities',                    ontarioRelevant: true,  color: 'text-yellow-700',  gradientFrom: 'from-yellow-600',  gradientTo: 'to-lime-400'    },
  spring_wheat: { emoji: '🌱', displayName: 'Spring Wheat', defaultYield: 68,  peakMonths: [8,9,10],      peakLabel: 'Aug–Oct',           peakReason: 'Post-harvest North American supply tightness',                      ontarioRelevant: true,  color: 'text-lime-600',    gradientFrom: 'from-lime-500',    gradientTo: 'to-green-400'   },
  rice:         { emoji: '🍚', displayName: 'Rice',         defaultYield: 120, peakMonths: [11,12,1],     peakLabel: 'Nov–Jan',           peakReason: 'Global import demand and seasonal supply constraints',              ontarioRelevant: false, color: 'text-orange-600',  gradientFrom: 'from-orange-400',  gradientTo: 'to-amber-300'   },
  cotton:       { emoji: '☁️', displayName: 'Cotton',       defaultYield: 800, peakMonths: [3,4,5],       peakLabel: 'Mar–May',           peakReason: 'Textile manufacturing spring buying season',                        ontarioRelevant: false, color: 'text-blue-600',    gradientFrom: 'from-blue-400',    gradientTo: 'to-sky-300'     },
};

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function getTimingInfo(crop: string) {
  const meta = CROP_META[crop];
  if (!meta) return null;
  const now = new Date().getMonth() + 1;
  const isInPeak = meta.peakMonths.includes(now);
  if (isInPeak) return { label: 'In peak season now', monthsAway: 0, variant: 'peak' as const };
  const monthsAway = meta.peakMonths
    .map(m => m >= now ? m - now : m + 12 - now)
    .sort((a, b) => a - b)[0];
  const nextPeakMonth = meta.peakMonths
    .map(m => ({ m, away: m >= now ? m - now : m + 12 - now }))
    .sort((a, b) => a.away - b.away)[0];
  const monthName = MONTH_NAMES[(nextPeakMonth.m - 1 + 12) % 12];
  return {
    label: monthsAway === 1 ? `Peak next month (${monthName})` : `Peak in ${monthsAway} months (${monthName})`,
    monthsAway,
    variant: (monthsAway <= 1 ? 'soon' : monthsAway <= 3 ? 'moderate' : 'later') as 'soon' | 'moderate' | 'later',
  };
}

const TIMING_STYLES = {
  peak:     'bg-emerald-500/15 text-emerald-700 border-emerald-500/30',
  soon:     'bg-amber-500/15 text-amber-700 border-amber-500/30',
  moderate: 'bg-blue-500/15 text-blue-700 border-blue-500/30',
  later:    'bg-muted/50 text-muted-foreground border-border',
};

interface CropResult {
  crop: string;
  price: number;
  yieldPerAcre: number;
  grossRevenue: number;
  productionCost: number;
  netProfit: number;
  profitPerAcre: number;
  rank: number;
  timing: ReturnType<typeof getTimingInfo>;
  changePercent: number;
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <div className="w-8 h-8 rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center text-white font-black text-sm shadow-lg shadow-amber-500/30">1</div>;
  if (rank === 2) return <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-300 to-slate-400 flex items-center justify-center text-white font-black text-sm shadow">2</div>;
  if (rank === 3) return <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-amber-600 flex items-center justify-center text-white font-black text-sm shadow">3</div>;
  return <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-muted-foreground font-bold text-sm">{rank}</div>;
}

function CropCard({ result, acres, isTop }: { result: CropResult; acres: number; isTop: boolean }) {
  const meta = CROP_META[result.crop];
  const timing = result.timing;
  const isProfitable = result.netProfit >= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: (result.rank - 1) * 0.05 }}
      className={cn(
        "relative rounded-2xl border overflow-hidden bg-card flex flex-col",
        isTop ? "border-primary/30 shadow-lg shadow-primary/10" : "border-border"
      )}
    >
      {isTop && (
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-emerald-500/5 pointer-events-none" />
      )}

      {/* Top colour band */}
      <div className={cn("h-1.5 w-full bg-gradient-to-r", meta.gradientFrom, meta.gradientTo)} />

      <div className="p-5 flex flex-col gap-4 flex-1 relative">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0 bg-gradient-to-br", meta.gradientFrom, meta.gradientTo, "opacity-90")}>
              {meta.emoji}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-foreground text-base">{meta.displayName}</h3>
                {!meta.ontarioRelevant && (
                  <span className="text-[9px] bg-secondary text-muted-foreground px-1.5 py-0.5 rounded font-medium">Non-ON</span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-sm font-bold text-foreground">${result.price.toFixed(2)}</span>
                <span className="text-[10px] text-muted-foreground">/ bu</span>
                <span className={cn(
                  "text-[10px] font-bold flex items-center gap-0.5",
                  result.changePercent >= 0 ? "text-emerald-600" : "text-red-500"
                )}>
                  {result.changePercent >= 0 ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                  {Math.abs(result.changePercent).toFixed(2)}%
                </span>
              </div>
            </div>
          </div>
          <RankBadge rank={result.rank} />
        </div>

        {/* Revenue block */}
        <div className={cn(
          "rounded-xl p-3 border",
          isProfitable ? "bg-emerald-500/8 border-emerald-500/20" : "bg-red-500/8 border-red-500/20"
        )}>
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Net profit on {acres} acres</span>
            <span className={cn("text-[10px] font-bold", isProfitable ? "text-emerald-600" : "text-red-500")}>
              {isProfitable ? '+' : ''}${result.profitPerAcre.toFixed(0)}/ac
            </span>
          </div>
          <div className={cn("text-2xl font-black tabular-nums", isProfitable ? "text-emerald-600" : "text-red-500")}>
            {isProfitable ? '+' : ''}${Math.abs(result.netProfit).toLocaleString('en-CA', { maximumFractionDigits: 0 })}
          </div>
          <div className="text-[10px] text-muted-foreground mt-0.5">
            Rev ${result.grossRevenue.toLocaleString()} − Cost ${result.productionCost.toLocaleString()}
          </div>
        </div>

        {/* Yield & timing */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-secondary/50 px-3 py-2">
            <div className="text-[9px] text-muted-foreground uppercase tracking-wide mb-0.5">Yield est.</div>
            <div className="text-sm font-bold text-foreground">{result.yieldPerAcre} bu/ac</div>
            <div className="text-[9px] text-muted-foreground">{(result.yieldPerAcre * acres).toLocaleString()} bu total</div>
          </div>
          {timing && (
            <div className={cn("rounded-lg px-3 py-2 border", TIMING_STYLES[timing.variant])}>
              <div className="text-[9px] uppercase tracking-wide mb-0.5 font-semibold opacity-70">Sell timing</div>
              <div className="text-[11px] font-bold leading-tight">{timing.label}</div>
              <div className="text-[9px] opacity-70 mt-0.5">{meta.peakLabel}</div>
            </div>
          )}
        </div>

        {/* Peak reason */}
        {timing && (
          <p className="text-[10px] text-muted-foreground leading-relaxed border-t border-border/40 pt-2.5">
            <Calendar className="w-2.5 h-2.5 inline mr-1 -mt-0.5" />
            {meta.peakReason}
          </p>
        )}
      </div>
    </motion.div>
  );
}

export default function Optimizer() {
  const [acres, setAcres] = useState(100);
  const [costPerAcre, setCostPerAcre] = useState(350);
  const [fuelCostPerMile, setFuelCostPerMile] = useState(4.5);
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [showAi, setShowAi] = useState(false);
  const aiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const history = JSON.parse(localStorage.getItem('agrimatch_history') || '[]');
      if (history.length > 0) {
        const latest = history[0];
        if (latest.acres) setAcres(latest.acres);
        if (latest.costPerAcre) setCostPerAcre(latest.costPerAcre);
        if (latest.fuelCostPerMile) setFuelCostPerMile(latest.fuelCostPerMile);
      }
    } catch { /* ignore */ }
  }, []);

  const { data: prices, isLoading } = useQuery<CropPrice[]>({
    queryKey: ['all-commodity-prices'],
    queryFn: async () => {
      const res = await fetch('/api/agrimatch/all-commodity-prices');
      if (!res.ok) throw new Error('Failed');
      return res.json();
    },
    staleTime: 60000,
  });

  const results: CropResult[] = useMemo(() => {
    if (!prices) return [];
    const computed = prices.map(p => {
      const meta = CROP_META[p.crop];
      if (!meta) return null;
      const yieldPerAcre = meta.defaultYield;
      const bushels = acres * yieldPerAcre;
      const grossRevenue = Math.round(p.price * bushels);
      const productionCost = Math.round(costPerAcre * acres);
      const netProfit = grossRevenue - productionCost;
      const profitPerAcre = netProfit / acres;
      return {
        crop: p.crop,
        price: p.price,
        yieldPerAcre,
        grossRevenue,
        productionCost,
        netProfit,
        profitPerAcre,
        rank: 0,
        timing: getTimingInfo(p.crop),
        changePercent: p.changePercent,
      };
    }).filter(Boolean) as Omit<CropResult, 'rank'>[];

    return computed
      .sort((a, b) => b.netProfit - a.netProfit)
      .map((r, i) => ({ ...r, rank: i + 1 }));
  }, [prices, acres, costPerAcre]);

  const ontarioResults = useMemo(() => results.filter(r => CROP_META[r.crop]?.ontarioRelevant), [results]);
  const otherResults = useMemo(() => results.filter(r => !CROP_META[r.crop]?.ontarioRelevant), [results]);

  const best = results[0];

  const handleAiAnalysis = async () => {
    if (!prices || results.length === 0) return;
    setAiText('');
    setAiLoading(true);
    setAiError('');
    setShowAi(true);
    setTimeout(() => aiRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

    try {
      const res = await fetch('/api/agrimatch/crop-optimizer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acres,
          costPerAcre,
          fuelCostPerMile,
          rankings: results.map(r => ({
            crop: CROP_META[r.crop]?.displayName ?? r.crop,
            price: r.price,
            yieldPerAcre: r.yieldPerAcre,
            grossRevenue: r.grossRevenue,
            productionCost: r.productionCost,
            netProfit: r.netProfit,
            profitPerAcre: r.profitPerAcre,
            rank: r.rank,
            peakMonths: CROP_META[r.crop]?.peakLabel ?? '',
            changePercent: r.changePercent,
            ontarioRelevant: CROP_META[r.crop]?.ontarioRelevant ?? false,
          })),
        }),
      });

      if (!res.ok || !res.body) throw new Error('Stream failed');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const payload = line.slice(6).trim();
            if (payload === '[DONE]') break;
            try {
              const { text } = JSON.parse(payload);
              if (text) setAiText(prev => prev + text);
            } catch { /* skip */ }
          }
        }
      }
    } catch {
      setAiError('Could not generate AI analysis. Please try again.');
    } finally {
      setAiLoading(false);
    }
  };

  const currentMonth = MONTH_NAMES[new Date().getMonth()];

  return (
    <div className="h-full overflow-y-auto bg-background">

      {/* Hero header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-primary via-emerald-600 to-green-700 px-6 py-8">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 70% 50%, white 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
        <div className="relative max-w-4xl mx-auto">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="text-white/80 text-xs font-bold uppercase tracking-widest">AI-Powered</span>
          </div>
          <h1 className="text-2xl font-black text-white mb-1">Crop Profit Optimizer</h1>
          <p className="text-white/80 text-sm max-w-lg">
            Compare all 8 commodities at today's live prices on your exact acreage — ranked by net profit, with optimal sell timing for each.
          </p>
          <div className="mt-4 flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-1.5 text-white/90 text-xs bg-white/10 px-3 py-1.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              Live Yahoo Finance prices
            </div>
            <div className="text-white/70 text-xs">Updated {currentMonth} {new Date().getFullYear()}</div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">

        {/* Input card */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-bold text-foreground mb-4">Your Farm Details</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Acres</label>
              <input
                type="number" step="10" value={acres}
                onChange={e => setAcres(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-secondary/30 border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm font-semibold transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Cost / acre ($)</label>
              <input
                type="number" step="10" value={costPerAcre}
                onChange={e => setCostPerAcre(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-secondary/30 border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm font-semibold transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Fuel ($/mi)</label>
              <input
                type="number" step="0.10" value={fuelCostPerMile}
                onChange={e => setFuelCostPerMile(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-secondary/30 border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm font-semibold transition-all"
              />
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground mt-3">
            Yield defaults are Ontario averages — adjust on Dashboard for your field's actual performance.
          </p>
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <div className="flex items-center gap-3 text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Fetching live commodity prices...</span>
            </div>
          </div>
        )}

        {/* Best crop banner */}
        {best && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl bg-gradient-to-r from-primary/10 to-emerald-500/10 border border-primary/20 p-5 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary to-emerald-500 flex items-center justify-center text-3xl shadow-lg shadow-primary/25">
                {CROP_META[best.crop]?.emoji}
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-0.5">Top opportunity right now</div>
                <div className="text-xl font-black text-foreground">{CROP_META[best.crop]?.displayName}</div>
                <div className="text-sm text-muted-foreground">
                  ${best.price.toFixed(2)}/bu · Est. {best.profitPerAcre >= 0 ? '+' : ''}${best.profitPerAcre.toFixed(0)}/ac profit
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] text-muted-foreground mb-0.5">Net profit on {acres} acres</div>
              <div className={cn("text-2xl font-black", best.netProfit >= 0 ? "text-emerald-600" : "text-red-500")}>
                {best.netProfit >= 0 ? '+' : ''}${Math.abs(best.netProfit).toLocaleString('en-CA', { maximumFractionDigits: 0 })}
              </div>
            </div>
          </motion.div>
        )}

        {/* Ontario crops grid */}
        {ontarioResults.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-sm font-bold text-foreground">Ontario Grain Crops</h2>
              <span className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">{ontarioResults.length} crops · ranked by net profit</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {ontarioResults.map(r => (
                <CropCard key={r.crop} result={r} acres={acres} isTop={r.rank === 1} />
              ))}
            </div>
          </div>
        )}

        {/* Other crops */}
        {otherResults.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-sm font-bold text-foreground">Other Tracked Commodities</h2>
              <span className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">Not typical Ontario crops</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {otherResults.map(r => (
                <CropCard key={r.crop} result={r} acres={acres} isTop={false} />
              ))}
            </div>
          </div>
        )}

        {/* Seasonal timing legend */}
        {results.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-5">
            <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" /> Seasonal Price Calendar
            </h3>
            <div className="grid grid-cols-12 gap-0.5 mb-3">
              {MONTH_NAMES.map((m, i) => {
                const monthNum = i + 1;
                const cropsInPeak = ontarioResults.filter(r => CROP_META[r.crop]?.peakMonths.includes(monthNum));
                const isCurrentMonth = monthNum === new Date().getMonth() + 1;
                return (
                  <div key={m} className="text-center group relative">
                    <div className={cn(
                      "text-[9px] font-bold mb-1",
                      isCurrentMonth ? "text-primary" : "text-muted-foreground"
                    )}>{m}</div>
                    <div className={cn(
                      "h-8 rounded flex flex-col gap-0.5 items-center justify-center p-0.5 transition-all",
                      isCurrentMonth ? "ring-2 ring-primary/40 bg-primary/5" : "bg-secondary/30"
                    )}>
                      {cropsInPeak.slice(0, 3).map(r => (
                        <div key={r.crop} className="text-[8px] leading-none">{CROP_META[r.crop]?.emoji}</div>
                      ))}
                      {cropsInPeak.length === 0 && <div className="w-1 h-1 rounded-full bg-border" />}
                    </div>
                    {isCurrentMonth && (
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary" />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Info className="w-3 h-3" />
              Emojis show which crops typically peak in that month. Current month highlighted.
            </div>
          </div>
        )}

        {/* AI Analysis section */}
        {results.length > 0 && (
          <div ref={aiRef} className="rounded-2xl border border-border overflow-hidden">
            {!showAi ? (
              <button
                onClick={handleAiAnalysis}
                className="w-full p-6 flex items-center justify-between hover:bg-secondary/20 transition-colors group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-emerald-500 flex items-center justify-center shadow-lg shadow-primary/25">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div className="text-left">
                    <div className="font-bold text-foreground text-sm">Get AI Crop Recommendation</div>
                    <div className="text-xs text-muted-foreground mt-0.5">GPT-5.2 analysis of your best crop, optimal timing, and next season strategy</div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
              </button>
            ) : (
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-emerald-500 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-foreground">AI Crop Recommendation</div>
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                      GPT-5.2 · Ontario grain specialist
                    </div>
                  </div>
                  {!aiLoading && (
                    <button onClick={handleAiAnalysis} className="ml-auto text-xs text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors">
                      <Zap className="w-3 h-3" /> Regenerate
                    </button>
                  )}
                </div>

                {aiError && (
                  <p className="text-sm text-red-500">{aiError}</p>
                )}

                {(aiLoading && !aiText) && (
                  <div className="flex items-center gap-2 text-muted-foreground py-4">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm">Analyzing {results.length} crops across live market data...</span>
                  </div>
                )}

                {aiText && (
                  <div
                    className="text-sm text-foreground leading-relaxed space-y-3 prose-like"
                    dangerouslySetInnerHTML={{
                      __html: aiText
                        .replace(/\*\*([^*]+)\*\*/g, '<strong class="text-foreground font-bold">$1</strong>')
                        .replace(/\n\n/g, '</p><p class="mt-3">')
                        .replace(/\n/g, '<br/>')
                    }}
                  />
                )}

                {aiLoading && aiText && (
                  <span className="inline-block w-1 h-4 bg-primary animate-pulse ml-0.5 rounded-sm" />
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
