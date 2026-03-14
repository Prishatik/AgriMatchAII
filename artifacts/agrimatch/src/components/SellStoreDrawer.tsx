import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Warehouse, TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle2, DollarSign, Package, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CommodityData {
  price: number;
  changePercent: number;
  change: number;
  unit: string;
}

interface SellStoreDrawerProps {
  open: boolean;
  onClose: () => void;
  quantity: number;
  crop: string;
  commodityData: CommodityData | null;
  totalProductionCostPerBu: number;
  farmAddress?: string;
  topCityName?: string;
  topCityNetRevenue?: number;
}

function getSellStoreRecommendation(
  quantity: number,
  storageCap: number,
  commodityData: CommodityData | null,
  breakEvenPerBu: number,
) {
  if (!commodityData) return { sellPct: 70, storePct: 30, urgency: 'medium' as const };

  const { price, changePercent } = commodityData;
  const aboveBreakEven = price > breakEvenPerBu;

  let baseSellPct = 50;

  if (changePercent <= -3) baseSellPct = 85;
  else if (changePercent <= -1) baseSellPct = 65;
  else if (changePercent <= 0.5) baseSellPct = 55;
  else if (changePercent <= 2) baseSellPct = 35;
  else baseSellPct = 20;

  if (!aboveBreakEven) baseSellPct = 100;

  const maxStoreBu = storageCap;
  const storeCapPct = quantity > 0 ? Math.floor((maxStoreBu / quantity) * 100) : 0;
  const storePct = Math.min(100 - baseSellPct, storeCapPct);
  const sellPct = 100 - storePct;

  const urgency = sellPct >= 70 ? 'high' as const
    : sellPct >= 45 ? 'medium' as const
    : 'low' as const;

  return { sellPct, storePct, urgency };
}

export function SellStoreDrawer({
  open,
  onClose,
  quantity,
  crop,
  commodityData,
  totalProductionCostPerBu,
  farmAddress,
  topCityName,
  topCityNetRevenue,
}: SellStoreDrawerProps) {
  const [storageCap, setStorageCap] = useState<number>(Math.round(quantity * 0.3));

  const { sellPct, storePct, urgency } = useMemo(
    () => getSellStoreRecommendation(quantity, storageCap, commodityData, totalProductionCostPerBu),
    [quantity, storageCap, commodityData, totalProductionCostPerBu]
  );

  const sellBu = Math.round((sellPct / 100) * quantity);
  const storeBu = quantity - sellBu;

  const priceAboveBreakEven = commodityData ? commodityData.price > totalProductionCostPerBu : false;
  const trend = commodityData ? (
    commodityData.changePercent > 1 ? 'rising' :
    commodityData.changePercent < -1 ? 'falling' : 'stable'
  ) : 'stable';

  const factors: { label: string; value: string; positive: boolean; icon: React.ReactNode }[] = [];
  if (commodityData) {
    factors.push({
      label: 'Market trend',
      value: trend === 'rising' ? `Rising ${commodityData.changePercent.toFixed(2)}% — hold for higher price` :
             trend === 'falling' ? `Falling ${Math.abs(commodityData.changePercent).toFixed(2)}% — sell sooner` :
             'Stable — balanced split recommended',
      positive: trend !== 'falling',
      icon: trend === 'rising' ? <TrendingUp className="w-3.5 h-3.5" /> :
            trend === 'falling' ? <TrendingDown className="w-3.5 h-3.5" /> :
            <Minus className="w-3.5 h-3.5" />,
    });
    factors.push({
      label: 'Break-even',
      value: priceAboveBreakEven
        ? `$${commodityData.price.toFixed(2)}/bu > $${totalProductionCostPerBu.toFixed(2)}/bu cost — profitable`
        : `$${commodityData.price.toFixed(2)}/bu < $${totalProductionCostPerBu.toFixed(2)}/bu cost — selling at loss`,
      positive: priceAboveBreakEven,
      icon: <DollarSign className="w-3.5 h-3.5" />,
    });
  }
  factors.push({
    label: 'Storage capacity',
    value: storageCap >= quantity
      ? `Can store all ${quantity.toLocaleString()} bu on-farm`
      : `${storageCap.toLocaleString()} bu available (${Math.round((storageCap / quantity) * 100)}% of harvest)`,
    positive: storageCap > 0,
    icon: <Warehouse className="w-3.5 h-3.5" />,
  });

  const URGENCY_CONFIG = {
    high: { label: 'Sell Most Now', color: 'text-amber-500', bg: 'bg-amber-500/10 border-amber-500/30' },
    medium: { label: 'Balanced Split', color: 'text-blue-500', bg: 'bg-blue-500/10 border-blue-500/30' },
    low: { label: 'Prioritize Storage', color: 'text-emerald-500', bg: 'bg-emerald-500/10 border-emerald-500/30' },
  } as const;
  const urgencyConfig = URGENCY_CONFIG[urgency] ?? URGENCY_CONFIG.medium;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 bg-black/50 z-[500] backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-[510] bg-background border-t border-border shadow-2xl rounded-t-2xl max-h-[85vh] overflow-y-auto"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-border" />
            </div>

            {/* Header */}
            <div className="px-6 py-4 flex items-center justify-between border-b border-border">
              <div>
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Package className="w-5 h-5 text-primary" />
                  Sell vs Store Advisor
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {quantity.toLocaleString()} bu {crop} · {farmAddress ?? 'Ontario farm'}
                </p>
              </div>
              <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-6 max-w-3xl mx-auto">

              {/* Storage capacity input */}
              <div className="space-y-2">
                <label className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Warehouse className="w-4 h-4 text-muted-foreground" />
                  On-farm storage capacity
                </label>
                <div className="flex items-center gap-3">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      value={storageCap}
                      min={0}
                      max={quantity}
                      step={100}
                      onChange={e => setStorageCap(Math.min(quantity, Math.max(0, Number(e.target.value))))}
                      className="w-full px-3 py-2.5 rounded-lg bg-secondary/30 border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm transition-all"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">bu</span>
                  </div>
                  <div className="flex gap-2">
                    {[0.1, 0.25, 0.5].map(frac => (
                      <button
                        key={frac}
                        onClick={() => setStorageCap(Math.round(quantity * frac))}
                        className="text-xs px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground font-medium transition-colors"
                      >
                        {Math.round(frac * 100)}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recommendation badge */}
              <div className={cn("rounded-xl border p-4 flex items-center gap-3", urgencyConfig.bg)}>
                <div className={cn("text-2xl font-black", urgencyConfig.color)}>
                  {sellPct}%
                </div>
                <div>
                  <p className={cn("text-sm font-bold", urgencyConfig.color)}>{urgencyConfig.label}</p>
                  <p className="text-xs text-muted-foreground">Based on current market conditions and your storage</p>
                </div>
                <ChevronRight className={cn("w-5 h-5 ml-auto", urgencyConfig.color)} />
              </div>

              {/* Storage buffer bar */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground">Storage Buffer Analysis</h3>
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>{storeBu.toLocaleString()} bu storable of {quantity.toLocaleString()} bu total</span>
                </div>

                {/* Progress bar */}
                <div className="relative h-5 rounded-full overflow-hidden bg-secondary border border-border">
                  <motion.div
                    className="absolute left-0 top-0 h-full bg-gradient-to-r from-emerald-500 to-emerald-400 flex items-center justify-end pr-2"
                    style={{ width: `${storePct}%` }}
                    initial={{ width: 0 }}
                    animate={{ width: `${storePct}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                  >
                    {storePct > 12 && (
                      <span className="text-[9px] font-bold text-white">{storePct}%</span>
                    )}
                  </motion.div>
                  <motion.div
                    className="absolute right-0 top-0 h-full bg-gradient-to-l from-amber-500 to-amber-400 flex items-center justify-start pl-2"
                    style={{ width: `${sellPct}%` }}
                    initial={{ width: 0 }}
                    animate={{ width: `${sellPct}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
                  >
                    {sellPct > 12 && (
                      <span className="text-[9px] font-bold text-white">{sellPct}%</span>
                    )}
                  </motion.div>
                </div>

                <div className="flex gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                    <span className="text-muted-foreground">Store <span className="font-semibold text-foreground">{storeBu.toLocaleString()} bu</span> ({storePct}%)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                    <span className="text-muted-foreground">Sell now <span className="font-semibold text-foreground">{sellBu.toLocaleString()} bu</span> ({sellPct}%)</span>
                  </div>
                </div>
              </div>

              {/* Decision factors */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Decision Factors</h3>
                <div className="space-y-2">
                  {factors.map((f, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-secondary/20 border border-border">
                      <div className={cn("mt-0.5 shrink-0", f.positive ? "text-emerald-500" : "text-amber-500")}>
                        {f.positive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">{f.label}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{f.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sell now revenue estimate */}
              {commodityData && (
                <div className="rounded-xl bg-gradient-to-br from-primary/5 to-emerald-500/5 border border-primary/20 p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-foreground">Revenue Estimate</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="text-center p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                      <p className="text-[10px] uppercase tracking-wider text-amber-600 font-bold mb-1">Sell Now</p>
                      <p className="text-lg font-black text-amber-500">
                        ${(sellBu * commodityData.price).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </p>
                      <p className="text-[10px] text-muted-foreground">{sellBu.toLocaleString()} bu × ${commodityData.price.toFixed(2)}</p>
                      {topCityName && (
                        <p className="text-[9px] text-muted-foreground mt-1">Best buyer: {topCityName}</p>
                      )}
                    </div>
                    <div className="text-center p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                      <p className="text-[10px] uppercase tracking-wider text-emerald-600 font-bold mb-1">Store & Wait</p>
                      <p className="text-lg font-black text-emerald-500">
                        {storeBu > 0 ? `${storeBu.toLocaleString()} bu` : '—'}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {storeBu > 0
                          ? `+${(trend === 'rising' ? 2.5 : 0.5).toFixed(1)}% gain if market holds`
                          : 'No storage allocated'}
                      </p>
                      {storeBu > 0 && (
                        <p className="text-[9px] text-muted-foreground mt-1">
                          Est. value: ${(storeBu * commodityData.price * (trend === 'rising' ? 1.025 : 1.005)).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[10px] text-muted-foreground text-center pb-2">
                Estimates based on current market price. For personalised storage advice, ask the AI Advisor.
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
