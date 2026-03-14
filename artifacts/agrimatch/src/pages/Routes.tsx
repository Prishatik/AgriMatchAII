import React, { useState, useEffect } from 'react';
import { useCalculateProfitability } from '@workspace/api-client-react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Truck, DollarSign, Star, ChevronUp, ChevronDown, ArrowUpDown, AlertTriangle, Leaf, Warehouse, Clock, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

const SCORE_COLOR = (s: number) => {
  const hue = Math.round((s / 100) * 120);
  return `hsl(${hue}, 72%, 44%)`;
};

const REGION_COLORS: Record<string, string> = {
  Southern: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  Eastern: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  Central: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  Northern: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
};

type SortKey = 'profitabilityScore' | 'netRevenue' | 'transportCost' | 'city.distanceMiles' | 'effectivePrice';

interface StoredCalc {
  crop: string;
  quantity: number;
  fuelCostPerMile: number;
  marketPrice: number;
  laborCostPerBushel: number;
  results: any[];
  timestamp: number;
}

export default function Routes() {
  const [stored, setStored] = useState<StoredCalc | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('profitabilityScore');
  const [sortAsc, setSortAsc] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const calcMutation = useCalculateProfitability();

  useEffect(() => {
    try {
      const history = JSON.parse(localStorage.getItem('agrimatch_history') || '[]');
      if (history.length > 0) {
        const latest = history[0];
        setStored({
          crop: latest.crop,
          quantity: latest.quantity,
          fuelCostPerMile: latest.fuelCostPerMile,
          marketPrice: latest.marketPrice,
          laborCostPerBushel: latest.laborCostPerBushel,
          results: latest.results.map((r: any) => ({
            city: { id: r.cityName.toLowerCase().replace(/\W/g, ''), name: r.cityName, distanceMiles: r.distanceMiles, region: 'Ontario', premium: 0, waitTimeHours: 1, demandScore: r.score, marketCapacity: 50000, weather: null },
            profitabilityScore: r.score,
            netRevenue: r.netRevenue,
            effectivePrice: latest.marketPrice,
            transportCost: 0,
            siloFees: 0,
            laborCost: 0,
            harvestRecommendation: r.recommendation,
            scoreLabel: r.score >= 80 ? 'Excellent' : r.score >= 60 ? 'Good' : 'Fair',
          })),
          timestamp: latest.timestamp,
        });
      }
    } catch { /* ignore */ }
  }, []);

  const results = stored?.results ?? [];

  const sorted = [...results].sort((a, b) => {
    const valA = sortKey.includes('.') ? a[sortKey.split('.')[0]][sortKey.split('.')[1]] : a[sortKey];
    const valB = sortKey.includes('.') ? b[sortKey.split('.')[0]][sortKey.split('.')[1]] : b[sortKey];
    return sortAsc ? valA - valB : valB - valA;
  });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(v => !v);
    else { setSortKey(key); setSortAsc(false); }
  };

  const SortBtn = ({ k, label }: { k: SortKey; label: string }) => (
    <button
      onClick={() => handleSort(k)}
      className={cn(
        "flex items-center gap-1 text-xs font-semibold transition-colors",
        sortKey === k ? "text-primary" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {label}
      {sortKey === k
        ? (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)
        : <ArrowUpDown className="w-3 h-3 opacity-40" />}
    </button>
  );

  const refresh = () => {
    if (!stored) return;
    calcMutation.mutate({
      data: {
        crop: stored.crop,
        quantity: stored.quantity,
        fuelCostPerMile: stored.fuelCostPerMile,
        marketPrice: stored.marketPrice,
        laborCostPerBushel: stored.laborCostPerBushel,
      }
    }, {
      onSuccess: (resp) => {
        const updated: StoredCalc = { ...stored, results: resp.results, timestamp: Date.now() };
        setStored(updated);
        localStorage.setItem('agrimatch_last_calc', JSON.stringify(updated));
      }
    });
  };

  if (!stored || results.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 text-center px-8">
        <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center text-3xl">🗺️</div>
        <h2 className="text-xl font-bold text-foreground">No route analysis yet</h2>
        <p className="text-sm text-muted-foreground max-w-xs">
          Go to the Dashboard, fill in your crop details, and click "Analyze Ontario Market" — then come back here to compare all 16 buyers.
        </p>
        <a href="/" className="mt-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors">
          Go to Dashboard →
        </a>
      </div>
    );
  }

  const age = Math.round((Date.now() - stored.timestamp) / 60000);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border bg-card flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
            <GitBranchIcon />
            Ontario Buyer Routes
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {results.length} buyers · {stored.quantity.toLocaleString()} bu {stored.crop} · ${stored.marketPrice.toFixed(2)}/bu market price
            <span className="ml-2 text-muted-foreground/60">· last updated {age < 1 ? 'just now' : `${age}m ago`}</span>
          </p>
        </div>
        <button
          onClick={refresh}
          disabled={calcMutation.isPending}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary border border-border text-sm font-medium hover:bg-secondary/70 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", calcMutation.isPending && "animate-spin")} />
          Refresh
        </button>
      </div>

      {/* Summary bar */}
      <div className="px-6 py-3 bg-secondary/20 border-b border-border shrink-0 flex items-center gap-6 overflow-x-auto">
        {[
          { label: 'Best buyer', value: sorted[0]?.city.name, sub: `Score ${sorted[0]?.profitabilityScore}/100` },
          { label: 'Top net revenue', value: `$${sorted[0]?.netRevenue.toLocaleString()}`, sub: sorted[0]?.city.name },
          { label: 'Worst buyer', value: sorted[sorted.length - 1]?.city.name, sub: `Score ${sorted[sorted.length - 1]?.profitabilityScore}/100` },
          { label: 'Avg score', value: Math.round(results.reduce((s, r) => s + r.profitabilityScore, 0) / results.length), sub: 'across 16 buyers' },
        ].map((s, i) => (
          <div key={i} className="shrink-0">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{s.label}</p>
            <p className="text-sm font-bold text-foreground">{s.value}</p>
            <p className="text-[10px] text-muted-foreground">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Table header */}
      <div className="px-6 py-2.5 bg-secondary/10 border-b border-border shrink-0 grid grid-cols-[2rem_1fr_6rem_7rem_7rem_7rem_6rem] gap-4 items-center">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">#</span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Buyer / City</span>
        <SortBtn k="profitabilityScore" label="Score" />
        <SortBtn k="effectivePrice" label="Eff. Price" />
        <SortBtn k="transportCost" label="Transport" />
        <SortBtn k="netRevenue" label="Net Revenue" />
        <SortBtn k="city.distanceMiles" label="Distance" />
      </div>

      {/* Rows */}
      <div className="flex-1 overflow-y-auto">
        {sorted.map((r, idx) => {
          const isExpanded = expandedId === r.city.id;
          const scoreColor = SCORE_COLOR(r.profitabilityScore);
          return (
            <div key={r.city.id} className="border-b border-border/50 last:border-0">
              <button
                onClick={() => setExpandedId(isExpanded ? null : r.city.id)}
                className="w-full px-6 py-3.5 grid grid-cols-[2rem_1fr_6rem_7rem_7rem_7rem_6rem] gap-4 items-center hover:bg-secondary/20 transition-colors text-left"
              >
                <span className={cn("text-sm font-black", idx === 0 ? "text-primary" : "text-muted-foreground")}>
                  {idx === 0 ? '★' : idx + 1}
                </span>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">{r.city.name}</span>
                    {r.city.weather?.travelAlert && (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    )}
                    <span className={cn("text-[9px] font-semibold px-1.5 py-0.5 rounded border", REGION_COLORS[r.city.region] ?? 'bg-secondary text-muted-foreground border-border')}>
                      {r.city.region}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">{r.city.marketCapacity.toLocaleString()} bu capacity · {r.city.waitTimeHours}h wait</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-black"
                    style={{ background: scoreColor }}
                  >
                    {r.profitabilityScore}
                  </div>
                </div>

                <span className="text-sm font-semibold text-foreground">${r.effectivePrice.toFixed(2)}</span>
                <span className="text-sm text-red-500 font-medium">-${r.transportCost.toLocaleString()}</span>
                <span className={cn("text-sm font-bold", r.netRevenue >= 0 ? "text-emerald-500" : "text-red-500")}>
                  ${r.netRevenue.toLocaleString()}
                </span>
                <span className="text-sm text-muted-foreground">{r.city.distanceMiles} mi</span>
              </button>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 py-4 bg-secondary/10 border-t border-border/50 grid grid-cols-2 md:grid-cols-4 gap-4">
                      {[
                        { label: 'Price Premium', value: `+$${r.city.premium.toFixed(2)}/bu`, icon: <DollarSign className="w-3.5 h-3.5" />, color: 'text-emerald-500' },
                        { label: 'Silo Fees', value: `-$${r.siloFees.toFixed(0)}`, icon: <Warehouse className="w-3.5 h-3.5" />, color: 'text-amber-500' },
                        { label: 'Labor/Production', value: `-$${r.laborCost.toFixed(0)}`, icon: <Leaf className="w-3.5 h-3.5" />, color: 'text-blue-500' },
                        { label: 'Wait Time', value: `${r.city.waitTimeHours}h`, icon: <Clock className="w-3.5 h-3.5" />, color: 'text-muted-foreground' },
                        { label: 'Demand Score', value: `${r.city.demandScore}/100`, icon: <Star className="w-3.5 h-3.5" />, color: 'text-primary' },
                        { label: 'Weather', value: r.city.weather?.condition ?? 'N/A', icon: <span>🌤</span>, color: 'text-foreground' },
                        { label: 'Harvest Rec.', value: r.harvestRecommendation ?? 'N/A', icon: <span>🌾</span>, color: 'text-foreground' },
                        { label: 'Score Label', value: r.scoreLabel, icon: <span>📊</span>, color: 'text-foreground' },
                      ].map((item, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <span className={cn("mt-0.5 shrink-0", item.color)}>{item.icon}</span>
                          <div>
                            <p className="text-[10px] text-muted-foreground font-medium">{item.label}</p>
                            <p className={cn("text-xs font-semibold", item.color)}>{item.value}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GitBranchIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg>;
}
