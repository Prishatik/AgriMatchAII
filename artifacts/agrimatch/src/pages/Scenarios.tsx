import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart3, TrendingDown, Minus, TrendingUp, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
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
  scenarios: {
    bear: ScenarioResult;
    base: ScenarioResult;
    bull: ScenarioResult;
  };
}

const CROPS = ['wheat', 'corn', 'soybeans', 'rice', 'cotton'];
const CROP_PRICES: Record<string, number> = {
  wheat: 6.14, corn: 4.35, soybeans: 11.85, rice: 15.20, cotton: 0.82,
};
const FIELD = "w-full px-3 py-2.5 rounded-lg bg-secondary/30 border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all";

const SCENARIO_META = {
  bear: { label: 'Bear Case', icon: <TrendingDown className="w-4 h-4" />, color: 'text-red-500', bg: 'bg-red-500/10 border-red-500/20', delta: '-15% price', tag: 'bg-red-500' },
  base: { label: 'Base Case', icon: <Minus className="w-4 h-4" />, color: 'text-blue-500', bg: 'bg-blue-500/10 border-blue-500/20', delta: 'Current price', tag: 'bg-blue-500' },
  bull: { label: 'Bull Case', icon: <TrendingUp className="w-4 h-4" />, color: 'text-emerald-500', bg: 'bg-emerald-500/10 border-emerald-500/20', delta: '+15% price', tag: 'bg-emerald-500' },
} as const;

type ScenarioKey = keyof typeof SCENARIO_META;

export default function Scenarios() {
  const [crop, setCrop] = useState('wheat');
  const [quantity, setQuantity] = useState(5000);
  const [fuelCost, setFuelCost] = useState(4.50);
  const [prodCostPerBu, setProdCostPerBu] = useState(0.95);
  const [customPrice, setCustomPrice] = useState<string>('');
  const [expandedScenario, setExpandedScenario] = useState<ScenarioKey | null>(null);

  const basePrice = customPrice ? parseFloat(customPrice) : (CROP_PRICES[crop] ?? 6.14);

  const mutation = useMutation<ScenariosResponse, Error, void>({
    mutationFn: async () => {
      const res = await fetch('/api/agrimatch/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crop,
          quantity,
          baseMarketPrice: basePrice,
          fuelCostPerMile: fuelCost,
          laborCostPerBushel: prodCostPerBu,
        }),
      });
      if (!res.ok) throw new Error('Failed to run scenarios');
      return res.json();
    },
  });

  const data = mutation.data;

  const ScenarioCard = ({ key: _key, scenario, meta, data }: { key: string; scenario: ScenarioKey; meta: typeof SCENARIO_META[ScenarioKey]; data: ScenarioResult }) => {
    const isExpanded = expandedScenario === scenario;
    const netProfit = data.topNetRevenue - (prodCostPerBu * quantity);

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn("rounded-2xl border p-5 space-y-4 flex flex-col", meta.bg)}
      >
        {/* Header */}
        <div className="flex items-center gap-2">
          <span className={cn("p-1.5 rounded-lg text-white", meta.tag)}>{meta.icon}</span>
          <div>
            <h3 className={cn("text-sm font-bold", meta.color)}>{meta.label}</h3>
            <p className="text-[10px] text-muted-foreground">{meta.delta}</p>
          </div>
        </div>

        {/* Price badge */}
        <div className="text-center py-3 rounded-xl bg-background/60 border border-border/50">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Market Price</p>
          <p className={cn("text-2xl font-black", meta.color)}>${data.marketPrice.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">per bushel</p>
        </div>

        {/* Metrics */}
        <div className="space-y-2 text-xs">
          {[
            { label: 'Best buyer', value: data.topCity },
            { label: 'Top score', value: `${data.topScore}/100` },
            { label: 'Top net revenue', value: `$${data.topNetRevenue.toLocaleString()}`, highlight: true },
            { label: 'Total gross revenue', value: `$${data.totalRevenue.toLocaleString()}` },
            { label: 'Est. net profit', value: `${netProfit >= 0 ? '+' : ''}$${Math.round(netProfit).toLocaleString()}`, highlight: true },
          ].map((item, i) => (
            <div key={i} className="flex justify-between items-center">
              <span className="text-muted-foreground">{item.label}</span>
              <span className={cn("font-bold", item.highlight ? meta.color : "text-foreground")}>{item.value}</span>
            </div>
          ))}
        </div>

        {/* Expand top 5 cities */}
        <button
          onClick={() => setExpandedScenario(isExpanded ? null : scenario)}
          className="flex items-center justify-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mt-auto pt-2 border-t border-border/30"
        >
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {isExpanded ? 'Hide' : 'Show'} all 12 cities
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
                {data.results.map((r, i) => (
                  <div key={r.cityId} className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground w-4 text-right shrink-0">{i + 1}</span>
                    <div
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ background: `hsl(${Math.round((r.profitabilityScore / 100) * 120)}, 72%, 44%)` }}
                    />
                    <span className="flex-1 text-foreground truncate">{r.cityName}</span>
                    <span className="font-semibold text-foreground shrink-0">${r.netRevenue.toLocaleString()}</span>
                    <span className="text-muted-foreground w-8 text-right shrink-0">{r.profitabilityScore}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border bg-card shrink-0">
        <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          Profit Scenario Model
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">Bear, base, and bull market cases with weather-adjusted profit triggers</p>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
        {/* Inputs */}
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-bold text-foreground mb-4">Scenario Parameters</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">Crop</label>
              <select
                value={crop}
                onChange={e => { setCrop(e.target.value); setCustomPrice(''); }}
                className={FIELD}
              >
                {CROPS.map(c => <option key={c} value={c} className="capitalize">{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">Quantity (bu)</label>
              <input type="number" value={quantity} onChange={e => setQuantity(Number(e.target.value))} className={FIELD} />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">Base Price ($/bu)</label>
              <input
                type="number" step="0.01"
                value={customPrice || CROP_PRICES[crop]?.toFixed(2)}
                onChange={e => setCustomPrice(e.target.value)}
                className={FIELD}
                placeholder={CROP_PRICES[crop]?.toFixed(2)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">Fuel ($/mi)</label>
              <input type="number" step="0.10" value={fuelCost} onChange={e => setFuelCost(Number(e.target.value))} className={FIELD} />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">Prod. Cost ($/bu)</label>
              <input type="number" step="0.01" value={prodCostPerBu} onChange={e => setProdCostPerBu(Number(e.target.value))} className={FIELD} />
            </div>
          </div>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="mt-4 w-full py-2.5 rounded-lg font-bold text-white bg-gradient-to-r from-primary to-emerald-500 shadow-lg shadow-primary/25 hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
          >
            {mutation.isPending ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Modeling scenarios...
              </>
            ) : '+ Model Scenarios'}
          </button>
        </div>

        {mutation.isError && (
          <div className="flex items-center gap-2 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Failed to run scenarios. Please try again.
          </div>
        )}

        {/* Scenario cards */}
        {data && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {((['bear', 'base', 'bull'] as ScenarioKey[])).map(key => (
                <ScenarioCard
                  key={key}
                  scenario={key}
                  meta={SCENARIO_META[key]}
                  data={data.scenarios[key]}
                />
              ))}
            </div>

            {/* Summary insight */}
            <div className="rounded-2xl border border-border bg-card p-5">
              <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <span>💡</span> Scenario Comparison
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left pb-2 text-muted-foreground font-semibold">Metric</th>
                      <th className="text-right pb-2 text-red-500 font-semibold">Bear</th>
                      <th className="text-right pb-2 text-blue-500 font-semibold">Base</th>
                      <th className="text-right pb-2 text-emerald-500 font-semibold">Bull</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {[
                      { label: 'Market price', bear: `$${data.scenarios.bear.marketPrice.toFixed(2)}`, base: `$${data.scenarios.base.marketPrice.toFixed(2)}`, bull: `$${data.scenarios.bull.marketPrice.toFixed(2)}` },
                      { label: 'Best city', bear: data.scenarios.bear.topCity, base: data.scenarios.base.topCity, bull: data.scenarios.bull.topCity },
                      { label: 'Top net revenue', bear: `$${data.scenarios.bear.topNetRevenue.toLocaleString()}`, base: `$${data.scenarios.base.topNetRevenue.toLocaleString()}`, bull: `$${data.scenarios.bull.topNetRevenue.toLocaleString()}` },
                      { label: 'Gross revenue', bear: `$${data.scenarios.bear.totalRevenue.toLocaleString()}`, base: `$${data.scenarios.base.totalRevenue.toLocaleString()}`, bull: `$${data.scenarios.bull.totalRevenue.toLocaleString()}` },
                    ].map((row, i) => (
                      <tr key={i}>
                        <td className="py-2 text-muted-foreground">{row.label}</td>
                        <td className="py-2 text-right font-semibold text-foreground">{row.bear}</td>
                        <td className="py-2 text-right font-semibold text-foreground">{row.base}</td>
                        <td className="py-2 text-right font-semibold text-foreground">{row.bull}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] text-muted-foreground mt-3">
                Bear = −15% from base · Bull = +15% from base. Revenue shown for best Ontario buyer in each scenario.
              </p>
            </div>
          </>
        )}

        {!data && !mutation.isPending && (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <p className="text-3xl mb-3">📊</p>
            <p className="text-sm font-semibold text-foreground">Set your parameters above and click Model Scenarios</p>
            <p className="text-xs text-muted-foreground mt-1">We'll calculate bear, base, and bull profit outcomes across all 12 Ontario buyers</p>
          </div>
        )}
      </div>
    </div>
  );
}
