import React, { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingDown, Minus, TrendingUp, AlertCircle, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ScenarioResult {
  marketPrice: number;
  topCity: string;
  topScore: number;
  topNetRevenue: number;
  totalRevenue: number;
  results: { cityId: string; cityName: string; netRevenue: number; profitabilityScore: number }[];
}
interface ScenariosResponse {
  crop: string;
  quantity: number;
  baseMarketPrice: number;
  scenarios: { bear: ScenarioResult; base: ScenarioResult; bull: ScenarioResult };
}

const CROPS = [
  { value: 'wheat',        label: 'Wheat',        emoji: '🌾', price: 6.14 },
  { value: 'corn',         label: 'Corn',         emoji: '🌽', price: 4.35 },
  { value: 'soybeans',     label: 'Soybeans',     emoji: '🫘', price: 11.85 },
  { value: 'oats',         label: 'Oats',         emoji: '🌿', price: 3.40 },
  { value: 'canola',       label: 'Canola',       emoji: '🌼', price: 16.50 },
  { value: 'spring_wheat', label: 'Spring Wheat', emoji: '🌱', price: 6.80 },
  { value: 'rice',         label: 'Rice',         emoji: '🍚', price: 15.20 },
  { value: 'cotton',       label: 'Cotton',       emoji: '☁️', price: 0.82 },
];

const FIELD = "w-full px-3 py-2.5 rounded-lg bg-secondary/30 border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all";

const SCENARIO_CONFIG = {
  bear: {
    label: 'If Prices Drop 15%',
    sublabel: 'Pessimistic',
    whatCausesIt: 'Global oversupply, bumper harvests elsewhere, or weak export demand.',
    icon: <TrendingDown className="w-4 h-4" />,
    color: 'text-red-500',
    bg: 'bg-red-500/5 border-red-500/20',
    barColor: 'bg-red-500',
    tagBg: 'bg-red-500',
    prob: (trend: number) => trend > 1 ? 15 : trend < -1 ? 50 : 25,
  },
  base: {
    label: "Today's Market",
    sublabel: 'Realistic',
    whatCausesIt: 'Current market conditions — live price from Yahoo Finance futures.',
    icon: <Minus className="w-4 h-4" />,
    color: 'text-blue-500',
    bg: 'bg-blue-500/5 border-blue-500/20',
    barColor: 'bg-blue-500',
    tagBg: 'bg-blue-500',
    prob: (trend: number) => trend > 1 ? 45 : trend < -1 ? 35 : 50,
  },
  bull: {
    label: 'If Prices Rise 15%',
    sublabel: 'Optimistic',
    whatCausesIt: 'Drought in competing regions, supply disruptions, or strong Asian demand.',
    icon: <TrendingUp className="w-4 h-4" />,
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/5 border-emerald-500/20',
    barColor: 'bg-emerald-500',
    tagBg: 'bg-emerald-500',
    prob: (trend: number) => trend > 1 ? 40 : trend < -1 ? 15 : 25,
  },
} as const;

type ScenarioKey = keyof typeof SCENARIO_CONFIG;

export default function Scenarios() {
  const [crop, setCrop] = useState('wheat');
  const [quantity, setQuantity] = useState(5000);
  const [fuelCost, setFuelCost] = useState(4.50);
  const [prodCostPerBu, setProdCostPerBu] = useState(0.95);
  const [customPrice, setCustomPrice] = useState<string>('');
  const [expandedScenario, setExpandedScenario] = useState<ScenarioKey | null>(null);
  const [showExplainer, setShowExplainer] = useState(false);

  const cropMeta = CROPS.find(c => c.value === crop) ?? CROPS[0];
  const basePrice = customPrice ? parseFloat(customPrice) : cropMeta.price;

  const mutation = useMutation<ScenariosResponse, Error, void>({
    mutationFn: async () => {
      const res = await fetch('/api/agrimatch/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ crop, quantity, baseMarketPrice: basePrice, fuelCostPerMile: fuelCost, laborCostPerBushel: prodCostPerBu }),
      });
      if (!res.ok) throw new Error('Failed to run scenarios');
      return res.json();
    },
  });

  useEffect(() => { mutation.mutate(); }, []);

  const data = mutation.data;

  const bullRev = data?.scenarios.bull.topNetRevenue ?? 0;
  const bearRev = data?.scenarios.bear.topNetRevenue ?? 0;
  const baseRev = data?.scenarios.base.topNetRevenue ?? 0;
  const revRange = bullRev - bearRev || 1;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="px-6 py-4 border-b border-border bg-card shrink-0 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            What-If Profit Planner
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">See how your profit changes if grain prices fall, hold steady, or rise</p>
        </div>
        <button
          onClick={() => setShowExplainer(v => !v)}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-lg border border-border hover:bg-secondary/50"
        >
          <Info className="w-3.5 h-3.5" /> How it works
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
        <AnimatePresence>
          {showExplainer && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground space-y-1.5">
                <p className="font-semibold text-foreground text-sm">What does this tool do?</p>
                <p>Grain prices shift constantly. This planner shows you three realistic futures for your harvest — so you can make smarter decisions about when to sell.</p>
                <ul className="mt-2 space-y-1 pl-3 list-disc text-xs">
                  <li><strong className="text-red-500">If Prices Drop 15%</strong> — worst case: oversupply, global competition, or weak demand.</li>
                  <li><strong className="text-blue-500">Today's Market</strong> — what you'd earn if you sold right now at live futures prices.</li>
                  <li><strong className="text-emerald-500">If Prices Rise 15%</strong> — best case: drought elsewhere, strong exports, supply shocks.</li>
                </ul>
                <p className="text-xs mt-1.5">All calculations run across all 16 Canadian buyers (Ontario + national export hubs) and account for your fuel costs and production expenses.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Inputs */}
        <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Your Harvest Details</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Crop</label>
              <select value={crop} onChange={e => { setCrop(e.target.value); setCustomPrice(''); }} className={FIELD}>
                {CROPS.map(c => (
                  <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Quantity (bu)</label>
              <input type="number" value={quantity} onChange={e => setQuantity(Number(e.target.value))} className={FIELD} />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Today's Price ($/bu)</label>
              <input
                type="number" step="0.01"
                value={customPrice || cropMeta.price.toFixed(2)}
                onChange={e => setCustomPrice(e.target.value)}
                className={FIELD}
                placeholder={cropMeta.price.toFixed(2)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Fuel ($/mi)</label>
              <input type="number" step="0.10" value={fuelCost} onChange={e => setFuelCost(Number(e.target.value))} className={FIELD} />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Prod. Cost ($/bu)</label>
              <input type="number" step="0.01" value={prodCostPerBu} onChange={e => setProdCostPerBu(Number(e.target.value))} className={FIELD} />
            </div>
          </div>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="w-full py-2.5 rounded-xl font-bold text-white bg-gradient-to-r from-primary to-emerald-500 shadow-lg shadow-primary/20 hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
          >
            {mutation.isPending ? (
              <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Modeling your scenarios...</>
            ) : `Run What-If Scenarios for ${cropMeta.emoji} ${cropMeta.label}`}
          </button>
        </div>

        {mutation.isError && (
          <div className="flex items-center gap-2 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" /> Failed to run scenarios. Please try again.
          </div>
        )}

        {/* Results */}
        {data && (
          <>
            {/* Revenue range bar */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground">Your Profit Range for {cropMeta.emoji} {cropMeta.label.charAt(0).toUpperCase() + cropMeta.label.slice(1)}</p>
                  <p className="text-xs text-muted-foreground">{quantity.toLocaleString()} bu · best buyer in each scenario</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Upside vs. downside</p>
                  <p className="text-sm font-bold text-emerald-500">+${Math.abs(bullRev - baseRev).toLocaleString()} / −${Math.abs(baseRev - bearRev).toLocaleString()}</p>
                </div>
              </div>
              {/* Visual bar */}
              <div className="relative h-8 rounded-full overflow-hidden bg-secondary/50">
                <div
                  className="absolute left-0 top-0 bottom-0 bg-red-500/30 rounded-l-full"
                  style={{ width: `${Math.max(5, ((baseRev - bearRev) / revRange) * 100 * 0.5)}%` }}
                />
                <div
                  className="absolute right-0 top-0 bottom-0 bg-emerald-500/30 rounded-r-full"
                  style={{ width: `${Math.max(5, ((bullRev - baseRev) / revRange) * 100 * 0.5)}%` }}
                />
                <div
                  className="absolute top-1 bottom-1 w-1.5 bg-blue-500 rounded-full"
                  style={{ left: `calc(50% - 3px)` }}
                />
                <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-foreground">
                  ${Math.round(bearRev).toLocaleString()} — ${Math.round(bullRev).toLocaleString()}
                </div>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>Worst case (−15%)</span>
                <span>Today's price</span>
                <span>Best case (+15%)</span>
              </div>
            </div>

            {/* Three scenario cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['bear', 'base', 'bull'] as ScenarioKey[]).map((key, idx) => {
                const cfg = SCENARIO_CONFIG[key];
                const s = data.scenarios[key];
                const netProfit = s.topNetRevenue - (prodCostPerBu * quantity);
                const prob = cfg.prob(0);
                const isExpanded = expandedScenario === key;
                return (
                  <motion.div
                    key={key}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.07 }}
                    className={cn("rounded-2xl border flex flex-col overflow-hidden", cfg.bg)}
                  >
                    {/* Top accent bar */}
                    <div className={cn("h-1 w-full", cfg.barColor, "opacity-70")} />

                    <div className="p-5 flex flex-col flex-1 space-y-4">
                      {/* Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className={cn("p-2 rounded-xl text-white shrink-0", cfg.tagBg)}>{cfg.icon}</span>
                          <div>
                            <p className={cn("text-sm font-black", cfg.color)}>{cfg.label}</p>
                            <p className="text-[10px] text-muted-foreground">{cfg.sublabel}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[9px] text-muted-foreground uppercase tracking-wide">Likelihood</p>
                          <p className={cn("text-sm font-black", cfg.color)}>{prob}%</p>
                        </div>
                      </div>

                      {/* What causes it */}
                      <p className="text-[11px] text-muted-foreground leading-relaxed border-t border-border/30 pt-3">{cfg.whatCausesIt}</p>

                      {/* Price */}
                      <div className="text-center py-3 rounded-xl bg-background/60 border border-border/40">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Grain Price</p>
                        <p className={cn("text-2xl font-black tabular-nums", cfg.color)}>${s.marketPrice.toFixed(2)}</p>
                        <p className="text-[10px] text-muted-foreground">per bushel</p>
                      </div>

                      {/* Key numbers */}
                      <div className="space-y-2">
                        {[
                          { label: 'Best buyer', value: s.topCity, mono: false },
                          { label: 'Revenue (best buyer)', value: `$${s.topNetRevenue.toLocaleString()}`, highlight: true, mono: true },
                          { label: 'Est. net profit', value: `${netProfit >= 0 ? '+' : ''}$${Math.round(netProfit).toLocaleString()}`, highlight: true, mono: true, positive: netProfit >= 0 },
                        ].map((item, i) => (
                          <div key={i} className="flex justify-between items-center text-xs">
                            <span className="text-muted-foreground">{item.label}</span>
                            <span className={cn(
                              "font-bold",
                              item.highlight
                                ? ('positive' in item ? (item.positive ? 'text-emerald-500' : 'text-red-500') : cfg.color)
                                : "text-foreground",
                              item.mono ? "tabular-nums" : ""
                            )}>
                              {item.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Expand button */}
                      <button
                        onClick={() => setExpandedScenario(isExpanded ? null : key)}
                        className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors mt-auto pt-3 border-t border-border/30"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        {isExpanded ? 'Hide' : 'Show all'} {s.results.length} buyers
                      </button>

                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="space-y-1 pt-1">
                              {s.results.map((r, i) => (
                                <div key={r.cityId} className="flex items-center gap-2 text-xs">
                                  <span className="text-muted-foreground w-4 text-right shrink-0">{i + 1}</span>
                                  <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: `hsl(${Math.round((r.profitabilityScore / 100) * 120)}, 72%, 44%)` }} />
                                  <span className="flex-1 text-foreground truncate">{r.cityName}</span>
                                  <span className="font-semibold tabular-nums">${r.netRevenue.toLocaleString()}</span>
                                  <span className="text-muted-foreground w-8 text-right">{r.profitabilityScore}</span>
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Comparison table */}
            <div className="rounded-2xl border border-border bg-card p-5">
              <h3 className="text-sm font-bold text-foreground mb-4">Side-by-Side Comparison</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left pb-2.5 text-muted-foreground font-semibold pr-4">Metric</th>
                      <th className="text-right pb-2.5 pr-4"><span className="text-red-500 font-bold">↓ Drop 15%</span></th>
                      <th className="text-right pb-2.5 pr-4"><span className="text-blue-500 font-bold">= Today</span></th>
                      <th className="text-right pb-2.5"><span className="text-emerald-500 font-bold">↑ Rise 15%</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {[
                      { label: 'Price/bu', bear: `$${data.scenarios.bear.marketPrice.toFixed(2)}`, base: `$${data.scenarios.base.marketPrice.toFixed(2)}`, bull: `$${data.scenarios.bull.marketPrice.toFixed(2)}` },
                      { label: 'Best buyer', bear: data.scenarios.bear.topCity, base: data.scenarios.base.topCity, bull: data.scenarios.bull.topCity },
                      { label: 'Best revenue', bear: `$${data.scenarios.bear.topNetRevenue.toLocaleString()}`, base: `$${data.scenarios.base.topNetRevenue.toLocaleString()}`, bull: `$${data.scenarios.bull.topNetRevenue.toLocaleString()}` },
                      { label: 'Gross revenue', bear: `$${data.scenarios.bear.totalRevenue.toLocaleString()}`, base: `$${data.scenarios.base.totalRevenue.toLocaleString()}`, bull: `$${data.scenarios.bull.totalRevenue.toLocaleString()}` },
                    ].map((row, i) => (
                      <tr key={i}>
                        <td className="py-2.5 text-muted-foreground pr-4">{row.label}</td>
                        <td className="py-2.5 text-right font-semibold text-foreground pr-4">{row.bear}</td>
                        <td className="py-2.5 text-right font-semibold text-foreground pr-4">{row.base}</td>
                        <td className="py-2.5 text-right font-semibold text-foreground">{row.bull}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] text-muted-foreground mt-3 flex items-center gap-1.5">
                <Info className="w-3 h-3" />
                Revenue shown for best buyer in each scenario · Production costs already subtracted · Includes fuel &amp; storage fees
              </p>
            </div>
          </>
        )}

        {!data && !mutation.isPending && (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <p className="text-4xl mb-3">🌡️</p>
            <p className="text-sm font-semibold text-foreground">Enter your harvest details above</p>
            <p className="text-xs text-muted-foreground mt-1.5 max-w-sm mx-auto">We'll show you your best and worst-case profits across all 16 Canadian buyers — Ontario + national export hubs.</p>
          </div>
        )}
      </div>
    </div>
  );
}
