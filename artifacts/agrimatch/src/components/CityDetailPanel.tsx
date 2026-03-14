import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { X, MapPin, DollarSign, Activity, Leaf, Thermometer, Wind, CloudRain, CheckCircle, AlertTriangle, Clock } from 'lucide-react';
import { CityResult, OntarioCity } from '@workspace/api-client-react';
import { ScoreGauge } from './ScoreGauge';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip,
  ReferenceLine, ResponsiveContainer
} from 'recharts';

interface CityDetailPanelProps {
  city: OntarioCity;
  result?: CityResult;
  quantity: number;
  marketPrice: number;
  fuelCostPerMile: number;
  laborCostPerBushel: number;
  onClose: () => void;
  onGetAdvice: () => void;
  isAdviceLoading: boolean;
}

function buildProfitCurve(
  city: OntarioCity,
  result: CityResult,
  currentQuantity: number,
  marketPrice: number,
  fuelCostPerMile: number,
  laborCostPerBushel: number,
): { qty: number; profit: number; optimal: boolean }[] {
  const cap = result.marketCapacity;
  const premium = city.premium;
  const siloFee = city.siloFeePerBushel;
  const fixedTransport = city.distanceMiles * fuelCostPerMile * 2;

  const profitAt = (q: number) => {
    if (q <= 0) return -fixedTransport;
    const effectivePremium = premium * (1 - q / (2 * cap));
    const revenue = (marketPrice + effectivePremium) * q;
    const costs = fixedTransport + (siloFee + laborCostPerBushel) * q;
    return revenue - costs;
  };

  const optimalQ = Math.max(0, cap * (marketPrice + premium - siloFee - laborCostPerBushel) / (premium || 0.01));
  const maxQ = Math.min(cap * 2, Math.max(optimalQ * 2, currentQuantity * 1.5, 10000));
  const steps = 60;
  const stepSize = maxQ / steps;

  const points: { qty: number; profit: number; optimal: boolean }[] = [];
  for (let i = 0; i <= steps; i++) {
    const q = Math.round(i * stepSize);
    points.push({ qty: q, profit: Math.round(profitAt(q)), optimal: false });
  }

  if (currentQuantity > 0 && !points.find(p => p.qty === currentQuantity)) {
    points.push({ qty: currentQuantity, profit: Math.round(profitAt(currentQuantity)), optimal: false });
    points.sort((a, b) => a.qty - b.qty);
  }

  return points;
}

function weatherIconAndColor(condition: string, travelAlert: boolean): { icon: React.ReactNode; color: string } {
  if (travelAlert) return { icon: <AlertTriangle className="w-4 h-4" />, color: 'text-amber-500' };
  if (condition.includes('Thunder')) return { icon: <CloudRain className="w-4 h-4" />, color: 'text-amber-600' };
  if (condition.includes('Snow')) return { icon: <Wind className="w-4 h-4" />, color: 'text-blue-400' };
  if (condition.includes('Rain') || condition.includes('Drizzle')) return { icon: <CloudRain className="w-4 h-4" />, color: 'text-blue-500' };
  if (condition.includes('Cloudy')) return { icon: <Wind className="w-4 h-4" />, color: 'text-gray-400' };
  return { icon: <CheckCircle className="w-4 h-4" />, color: 'text-emerald-500' };
}

function harvestStatusColor(recommendation: string): string {
  if (recommendation.startsWith('Ideal')) return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400';
  if (recommendation.startsWith('Conditions')) return 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-400';
  if (recommendation.startsWith('Minor')) return 'bg-amber-400/10 border-amber-400/30 text-amber-700 dark:text-amber-400';
  if (recommendation.startsWith('Delay')) return 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400';
  return 'bg-muted border-border text-muted-foreground';
}

const CustomChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const profit = payload[0]?.value;
  return (
    <div className="bg-card border border-border rounded-xl shadow-xl px-4 py-3 text-sm">
      <div className="font-semibold text-foreground mb-1">{Number(label).toLocaleString()} bu</div>
      <div className={profit >= 0 ? 'text-emerald-500 font-bold' : 'text-red-400 font-bold'}>
        {profit >= 0 ? '+' : ''}${profit.toLocaleString()}
      </div>
    </div>
  );
};

export function CityDetailPanel({
  city, result, quantity, marketPrice, fuelCostPerMile, laborCostPerBushel,
  onClose, onGetAdvice, isAdviceLoading
}: CityDetailPanelProps) {

  const profitCurve = useMemo(() => {
    if (!result) return [];
    return buildProfitCurve(city, result, quantity, marketPrice, fuelCostPerMile, laborCostPerBushel);
  }, [city, result, quantity, marketPrice, fuelCostPerMile, laborCostPerBushel]);

  const maxProfitPoint = useMemo(() => {
    if (!profitCurve.length) return null;
    return profitCurve.reduce((best, p) => p.profit > best.profit ? p : best, profitCurve[0]);
  }, [profitCurve]);

  const weather = city.weather;
  const harvestRec = result?.harvestRecommendation ?? '';
  const harvestBg = harvestStatusColor(harvestRec);

  const weatherMeta = weather ? weatherIconAndColor(weather.condition, weather.travelAlert) : null;

  return (
    <motion.div
      initial={{ x: '100%', opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0 }}
      transition={{ type: 'spring', damping: 26, stiffness: 210 }}
      className="absolute right-0 top-0 bottom-0 w-[380px] bg-card border-l border-border shadow-2xl z-[500] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border/50 bg-secondary/10 shrink-0">
        <div>
          <h2 className="text-xl font-display font-bold text-foreground leading-none">{city.name}</h2>
          <div className="flex items-center gap-1.5 mt-1.5">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-primary/10 text-primary">
              <MapPin className="w-2.5 h-2.5 mr-1" />{city.region}
            </span>
            <span className="text-[10px] text-muted-foreground">{city.distanceMiles} mi away</span>
          </div>
        </div>
        <button onClick={onClose} className="p-2 rounded-full hover:bg-muted text-muted-foreground transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">

        {/* Weather + Harvest Recommendation */}
        {weather && (
          <div className="px-5 pt-4 pb-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Thermometer className="w-3.5 h-3.5" /> Weather & Harvest Window
            </h3>

            {/* Weather row */}
            <div className="flex gap-2">
              <div className="flex-1 bg-background border border-border rounded-xl p-3 text-center">
                <div className="text-xl font-bold text-foreground">{weather.temperature}°C</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">Temperature</div>
              </div>
              <div className="flex-1 bg-background border border-border rounded-xl p-3 text-center">
                <div className="text-xl font-bold text-foreground">{weather.windSpeed}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">Wind km/h</div>
              </div>
              <div className="flex-1 bg-background border border-border rounded-xl p-3 text-center">
                <div className="text-xl font-bold text-foreground">{weather.precipitation}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">Precip mm</div>
              </div>
            </div>

            {/* Condition row */}
            <div className={`flex items-start gap-3 p-3 rounded-xl border text-sm font-medium ${weatherMeta ? weatherMeta.color : ''} ${weather.travelAlert ? 'bg-amber-500/10 border-amber-500/30' : 'bg-background border-border'}`}>
              <span className={`mt-0.5 ${weatherMeta?.color}`}>{weatherMeta?.icon}</span>
              <div>
                <div className="font-semibold">{weather.condition}{weather.travelAlert ? ' — TRAVEL ALERT' : ''}</div>
                <div className="text-xs opacity-80 mt-0.5">{weather.windSpeed} km/h winds · {weather.precipitation}mm precip</div>
              </div>
            </div>

            {/* Harvest recommendation */}
            {harvestRec && (
              <div className={`flex items-start gap-2.5 p-3 rounded-xl border text-sm ${harvestBg}`}>
                <Clock className="w-4 h-4 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-xs uppercase tracking-wide mb-0.5">Harvest Recommendation</div>
                  <div className="text-sm">{harvestRec}</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Profitability Score */}
        {result && (
          <div className="px-5 pt-3 pb-2">
            <div className="flex items-center justify-center p-4 bg-secondary/20 rounded-2xl border border-border/50">
              <ScoreGauge score={result.profitabilityScore} />
              <div className="ml-4">
                <div className="text-2xl font-display font-bold text-foreground">{result.profitabilityScore}/100</div>
                <div className="text-base font-semibold text-primary">{result.scoreLabel}</div>
                <div className="text-sm text-muted-foreground mt-0.5">{result.recommendedAction}</div>
              </div>
            </div>
          </div>
        )}

        {/* Financial Breakdown */}
        {result ? (
          <div className="px-5 pt-2 pb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5" /> Financial Breakdown
            </h3>
            <div className="bg-background border border-border rounded-xl overflow-hidden text-sm">
              <div className="px-4 py-2.5 border-b border-border/50 flex justify-between">
                <span className="text-muted-foreground">Market Price</span>
                <span className="font-medium">${marketPrice.toFixed(2)}/bu</span>
              </div>
              <div className="px-4 py-2.5 border-b border-border/50 flex justify-between">
                <span className="text-muted-foreground">Local Premium</span>
                <span className="font-medium text-emerald-500">+${city.premium.toFixed(2)}/bu</span>
              </div>
              <div className="px-4 py-2.5 border-b border-border/50 flex justify-between bg-secondary/10">
                <span className="font-medium">Effective Price</span>
                <span className="font-bold">${result.effectivePrice.toFixed(2)}/bu</span>
              </div>
              <div className="px-4 py-2.5 border-b border-border/50 flex justify-between text-red-400">
                <span>Transport Cost</span>
                <span>−${result.transportCost.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
              </div>
              <div className="px-4 py-2.5 border-b border-border/50 flex justify-between text-red-400">
                <span>Silo Fees</span>
                <span>−${result.siloFees.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
              </div>
              <div className="px-4 py-2.5 border-b border-border/50 flex justify-between text-red-400">
                <span>Labor Cost</span>
                <span>−${(result.laborCost ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
              </div>
              <div className="px-4 py-3 bg-primary/5 flex justify-between items-center">
                <span className="font-bold text-foreground">Net Revenue</span>
                <span className="text-xl font-display font-bold text-primary">
                  ${result.netRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-5 pt-3 pb-2">
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-amber-700 dark:text-amber-500">Run the calculator first</h4>
                <p className="text-xs text-amber-600/80 dark:text-amber-400/80 mt-1">Enter your crop details on the left to see net revenue for {city.name}.</p>
              </div>
            </div>
          </div>
        )}

        {/* Profit vs Quantity Chart */}
        {result && profitCurve.length > 0 && (
          <div className="px-5 pt-2 pb-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1.5">
              <Leaf className="w-3.5 h-3.5" /> Profit vs Quantity — {city.name}
            </h3>
            {maxProfitPoint && (
              <div className="text-[11px] text-muted-foreground mb-2">
                Peak profit at <span className="font-bold text-primary">{maxProfitPoint.qty.toLocaleString()} bu</span> → <span className="font-bold text-emerald-500">${maxProfitPoint.profit.toLocaleString()}</span>
              </div>
            )}
            <div className="bg-background border border-border rounded-xl p-3" style={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={profitCurve} margin={{ top: 8, right: 4, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`profit-gradient-${city.id}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                  <XAxis
                    dataKey="qty"
                    tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}
                    tick={{ fontSize: 9, fill: '#888' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`}
                    tick={{ fontSize: 9, fill: '#888' }}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <ChartTooltip content={<CustomChartTooltip />} />
                  <ReferenceLine x={quantity} stroke="#6366f1" strokeDasharray="4 2" strokeWidth={1.5}
                    label={{ value: 'You', position: 'top', fontSize: 9, fill: '#6366f1' }} />
                  {maxProfitPoint && (
                    <ReferenceLine x={maxProfitPoint.qty} stroke="#22c55e" strokeDasharray="4 2" strokeWidth={1.5}
                      label={{ value: 'Peak', position: 'top', fontSize: 9, fill: '#22c55e' }} />
                  )}
                  <ReferenceLine y={0} stroke="rgba(239,68,68,0.5)" strokeWidth={1} />
                  <Area
                    type="monotone"
                    dataKey="profit"
                    stroke="#22c55e"
                    strokeWidth={2.5}
                    fill={`url(#profit-gradient-${city.id})`}
                    dot={false}
                    activeDot={{ r: 4, fill: '#22c55e', stroke: 'white', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Market Stats */}
        <div className="px-5 pb-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" /> Market Stats
          </h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="bg-background border border-border rounded-xl p-3">
              <div className="text-xs text-muted-foreground">Population</div>
              <div className="font-semibold mt-0.5">{city.population.toLocaleString()}</div>
            </div>
            <div className="bg-background border border-border rounded-xl p-3">
              <div className="text-xs text-muted-foreground">Wait Time</div>
              <div className="font-semibold mt-0.5">{city.waitTimeHours} hrs</div>
            </div>
            <div className="bg-background border border-border rounded-xl p-3">
              <div className="text-xs text-muted-foreground">Demand Score</div>
              <div className="font-semibold mt-0.5">{city.demandScore}/100</div>
            </div>
            <div className="bg-background border border-border rounded-xl p-3">
              <div className="text-xs text-muted-foreground">Silo Fee</div>
              <div className="font-semibold mt-0.5">${city.siloFeePerBushel}/bu</div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer CTA */}
      {result && (
        <div className="px-5 py-4 border-t border-border/50 bg-card shrink-0">
          <button
            onClick={onGetAdvice}
            disabled={isAdviceLoading}
            className="w-full py-3 rounded-xl font-semibold text-white bg-foreground hover:bg-foreground/90 shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
          >
            {isAdviceLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                AI Analyzing...
              </span>
            ) : "Get AI Strategy Advice"}
          </button>
        </div>
      )}
    </motion.div>
  );
}
