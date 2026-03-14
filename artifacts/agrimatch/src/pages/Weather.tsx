import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Cloud, Thermometer, Droplets, Wind, AlertTriangle, CheckCircle, TrendingDown, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

const ONTARIO_LAT = 43.7;
const ONTARIO_LNG = -79.4;

interface OpenMeteoResponse {
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    et0_fao_evapotranspiration: number[];
  };
}

interface DayData {
  date: string;
  label: string;
  tMax: number;
  tMin: number;
  tAvg: number;
  precip: number;
  et0: number;
  gdd: number;
  isForecast: boolean;
}

function calcGDD(tMax: number, tMin: number, base = 10): number {
  return Math.max(0, (tMax + tMin) / 2 - base);
}

function riskLevel(value: number, thresholds: [number, number]): 'low' | 'medium' | 'high' {
  if (value <= thresholds[0]) return 'low';
  if (value <= thresholds[1]) return 'medium';
  return 'high';
}

const RISK_COLORS = { low: 'text-emerald-600 bg-emerald-500/10', medium: 'text-amber-600 bg-amber-500/10', high: 'text-red-600 bg-red-500/10' };
const RISK_ICONS = { low: CheckCircle, medium: AlertTriangle, high: AlertTriangle };

function MiniBar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <div className="h-full flex-1 flex items-end justify-center">
      <div
        className={cn("w-full rounded-t-sm transition-all", color)}
        style={{ height: `${Math.max(4, (value / max) * 100)}%` }}
      />
    </div>
  );
}

function TempBar({ tMin, tMax, absMin, absMax }: { tMin: number; tMax: number; absMin: number; absMax: number }) {
  const range = absMax - absMin || 1;
  const minPct = ((tMin - absMin) / range) * 100;
  const maxPct = ((tMax - absMin) / range) * 100;
  const widthPct = maxPct - minPct;

  return (
    <div className="relative h-2 rounded-full bg-muted w-full">
      <div
        className={cn("absolute h-full rounded-full", tMin < 2 ? "bg-blue-400" : tMax > 30 ? "bg-orange-400" : "bg-emerald-400")}
        style={{ left: `${minPct}%`, width: `${Math.max(widthPct, 4)}%` }}
      />
    </div>
  );
}

export default function Weather() {
  const { data, isLoading, error } = useQuery<OpenMeteoResponse>({
    queryKey: ['open-meteo-ontario'],
    queryFn: async () => {
      const params = new URLSearchParams({
        latitude: String(ONTARIO_LAT),
        longitude: String(ONTARIO_LNG),
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration',
        timezone: 'America/Toronto',
        past_days: '30',
        forecast_days: '7',
      });
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
      if (!res.ok) throw new Error('Weather fetch failed');
      return res.json();
    },
    staleTime: 30 * 60 * 1000,
  });

  const days: DayData[] = useMemo(() => {
    if (!data?.daily) return [];
    const today = new Date().toISOString().slice(0, 10);
    return data.daily.time.map((date, i) => ({
      date,
      label: new Date(date + 'T12:00:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }),
      tMax: data.daily.temperature_2m_max[i] ?? 0,
      tMin: data.daily.temperature_2m_min[i] ?? 0,
      tAvg: ((data.daily.temperature_2m_max[i] ?? 0) + (data.daily.temperature_2m_min[i] ?? 0)) / 2,
      precip: data.daily.precipitation_sum[i] ?? 0,
      et0: data.daily.et0_fao_evapotranspiration[i] ?? 0,
      gdd: calcGDD(data.daily.temperature_2m_max[i] ?? 0, data.daily.temperature_2m_min[i] ?? 0),
      isForecast: date > today,
    }));
  }, [data]);

  const past = useMemo(() => days.filter(d => !d.isForecast), [days]);
  const forecast = useMemo(() => days.filter(d => d.isForecast), [days]);

  const stats = useMemo(() => {
    if (!past.length) return null;
    const totalPrecip = past.reduce((s, d) => s + d.precip, 0);
    const totalET0 = past.reduce((s, d) => s + d.et0, 0);
    const totalGDD = past.reduce((s, d) => s + d.gdd, 0);
    const frostDays = past.filter(d => d.tMin < 0).length;
    const hotDays = past.filter(d => d.tMax > 30).length;
    const avgTemp = past.reduce((s, d) => s + d.tAvg, 0) / past.length;
    const waterDeficit = totalET0 - totalPrecip;
    const droughtRisk = riskLevel(waterDeficit, [10, 30]);
    const frostRisk = riskLevel(frostDays, [2, 5]);
    const heatRisk = riskLevel(hotDays, [3, 7]);
    const excessRisk = riskLevel(Math.max(0, totalPrecip - totalET0 - 20), [10, 40]);

    const yieldImpact = Math.round(
      (droughtRisk === 'high' ? -18 : droughtRisk === 'medium' ? -8 : 0) +
      (frostRisk === 'high' ? -12 : frostRisk === 'medium' ? -5 : 0) +
      (heatRisk === 'high' ? -8 : heatRisk === 'medium' ? -3 : 0) +
      (excessRisk === 'high' ? -10 : excessRisk === 'medium' ? -4 : 0)
    );

    return { totalPrecip, totalGDD, frostDays, hotDays, avgTemp, waterDeficit, droughtRisk, frostRisk, heatRisk, excessRisk, yieldImpact };
  }, [past]);

  const absMin = useMemo(() => Math.min(...days.map(d => d.tMin), 0), [days]);
  const absMax = useMemo(() => Math.max(...days.map(d => d.tMax), 25), [days]);
  const maxPrecip = useMemo(() => Math.max(...days.map(d => d.precip), 5), [days]);

  if (isLoading) return (
    <div className="h-full flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Cloud className="w-5 h-5 text-primary animate-pulse" />
        </div>
        <p className="text-sm text-muted-foreground">Loading Ontario weather data...</p>
      </div>
    </div>
  );

  if (error) return (
    <div className="h-full flex items-center justify-center">
      <div className="text-center space-y-2">
        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
        <p className="text-sm text-muted-foreground">Could not load weather data. Check your connection.</p>
      </div>
    </div>
  );

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">

        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Cloud className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-display font-bold text-foreground">Weather Impact</h1>
            <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full">LIVE · Open-Meteo</span>
          </div>
          <p className="text-sm text-muted-foreground">30-day Ontario agricultural weather — how current conditions affect your yield projections</p>
        </div>

        {/* Risk summary cards */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Drought Risk', risk: stats.droughtRisk, detail: `${stats.waterDeficit.toFixed(0)}mm deficit`, icon: Droplets },
              { label: 'Frost Risk', risk: stats.frostRisk, detail: `${stats.frostDays} frost days`, icon: Thermometer },
              { label: 'Heat Stress', risk: stats.heatRisk, detail: `${stats.hotDays} hot days (>30°C)`, icon: Thermometer },
              { label: 'Excess Moisture', risk: stats.excessRisk, detail: `${stats.totalPrecip.toFixed(0)}mm total rain`, icon: Cloud },
            ].map(({ label, risk, detail, icon: Icon }) => {
              const RIcon = RISK_ICONS[risk];
              return (
                <div key={label} className={cn("rounded-xl border border-border p-3 space-y-1.5", risk === 'high' ? 'border-red-200 bg-red-500/5' : risk === 'medium' ? 'border-amber-200 bg-amber-500/5' : 'border-emerald-200 bg-emerald-500/5')}>
                  <div className="flex items-center justify-between">
                    <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded capitalize", RISK_COLORS[risk])}>{risk}</span>
                  </div>
                  <div className="text-xs font-bold text-foreground">{label}</div>
                  <div className="text-[10px] text-muted-foreground">{detail}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Yield impact banner */}
        {stats && (
          <div className={cn(
            "rounded-xl border p-4 flex items-center gap-4",
            stats.yieldImpact < -10 ? "border-red-200 bg-red-500/5" : stats.yieldImpact < -4 ? "border-amber-200 bg-amber-500/5" : "border-emerald-200 bg-emerald-500/5"
          )}>
            <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shrink-0 text-2xl font-display font-black",
              stats.yieldImpact < -10 ? "bg-red-500/10 text-red-600" : stats.yieldImpact < -4 ? "bg-amber-500/10 text-amber-600" : "bg-emerald-500/10 text-emerald-600"
            )}>
              {stats.yieldImpact === 0 ? '✓' : `${stats.yieldImpact}%`}
            </div>
            <div>
              <div className="font-bold text-foreground text-sm">
                {stats.yieldImpact === 0 ? 'Conditions look normal — no yield adjustment needed' :
                  stats.yieldImpact < -10 ? `Significant weather stress — estimated ${stats.yieldImpact}% yield impact` :
                  `Mild weather pressure — estimated ${stats.yieldImpact}% yield adjustment`}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Based on 30-day Ontario weather data. Update your bu/ac in the calculator accordingly.
                {stats.totalGDD > 0 && ` · ${Math.round(stats.totalGDD)} growing degree days accumulated.`}
              </div>
            </div>
          </div>
        )}

        {/* 30-day charts */}
        <div className="bg-card border border-border rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground">30-Day Temperature & Precipitation</h2>
            <span className="text-[10px] text-muted-foreground">Southern Ontario · {ONTARIO_LAT}°N {Math.abs(ONTARIO_LNG)}°W</span>
          </div>

          {/* Temp range chart */}
          <div>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-2">
              <span className="flex items-center gap-1"><Thermometer className="w-3 h-3" />Temperature range (°C)</span>
              <span>{absMin.toFixed(0)}°C – {absMax.toFixed(0)}°C</span>
            </div>
            <div className="space-y-0.5">
              {days.map((d, i) => (
                <div key={d.date} className={cn("flex items-center gap-2", d.isForecast && "opacity-60")}>
                  {i % 5 === 0 || i === 0 ? (
                    <span className="text-[9px] text-muted-foreground w-10 shrink-0 text-right">{d.label}</span>
                  ) : (
                    <span className="w-10 shrink-0" />
                  )}
                  <TempBar tMin={d.tMin} tMax={d.tMax} absMin={absMin} absMax={absMax} />
                  <span className="text-[9px] text-muted-foreground w-16 shrink-0">
                    {d.tMin.toFixed(0)}° / {d.tMax.toFixed(0)}°
                  </span>
                  {d.isForecast && i === days.findIndex(dd => dd.isForecast) && (
                    <span className="text-[9px] text-primary font-bold shrink-0">▶ Forecast</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Precip bar chart */}
          <div>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-2">
              <Droplets className="w-3 h-3" />
              Precipitation (mm/day) — max {maxPrecip.toFixed(1)}mm
            </div>
            <div className="flex items-end gap-px h-16 w-full">
              {days.map(d => (
                <div key={d.date} className={cn("flex-1 flex items-end", d.isForecast && "opacity-60")}>
                  <div
                    title={`${d.label}: ${d.precip.toFixed(1)}mm`}
                    className={cn("w-full rounded-t-sm transition-all", d.isForecast ? "bg-blue-300" : "bg-blue-500")}
                    style={{ height: `${Math.max(2, (d.precip / maxPrecip) * 100)}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[9px] text-muted-foreground mt-1">
              <span>30 days ago</span>
              <span className="text-primary font-bold">▶ Forecast</span>
              <span>+7 days</span>
            </div>
          </div>
        </div>

        {/* 7-day forecast table */}
        {forecast.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-4">
            <h2 className="text-sm font-bold text-foreground mb-3">7-Day Forecast</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[10px] text-muted-foreground">
                    <th className="text-left pb-2 font-medium">Date</th>
                    <th className="text-right pb-2 font-medium">High</th>
                    <th className="text-right pb-2 font-medium">Low</th>
                    <th className="text-right pb-2 font-medium">Rain</th>
                    <th className="text-right pb-2 font-medium">GDD</th>
                    <th className="text-left pb-2 font-medium pl-3">Outlook</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {forecast.map(d => {
                    const hasFrost = d.tMin < 0;
                    const isHot = d.tMax > 28;
                    const isWet = d.precip > 15;
                    const outlook = hasFrost ? '❄️ Frost risk' : isHot ? '🌡️ Heat stress' : isWet ? '🌧️ Heavy rain' : d.precip > 5 ? '🌦️ Showers' : d.tAvg > 20 ? '☀️ Warm & dry' : '🌤️ Mild';
                    return (
                      <tr key={d.date}>
                        <td className="py-1.5 font-medium">{d.label}</td>
                        <td className={cn("text-right", d.tMax > 30 ? "text-orange-500 font-bold" : "")}>{d.tMax.toFixed(1)}°C</td>
                        <td className={cn("text-right", d.tMin < 0 ? "text-blue-500 font-bold" : "")}>{d.tMin.toFixed(1)}°C</td>
                        <td className="text-right">{d.precip.toFixed(1)}mm</td>
                        <td className="text-right">{d.gdd.toFixed(1)}</td>
                        <td className="pl-3">{outlook}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Agronomic tips */}
        {stats && (
          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">What This Means For Your Farm</h2>
            </div>
            <div className="space-y-2 text-sm text-muted-foreground">
              {stats.droughtRisk !== 'low' && (
                <div className="flex gap-2">
                  <span className="text-amber-500 shrink-0">▸</span>
                  <span><strong className="text-foreground">Water deficit of {stats.waterDeficit.toFixed(0)}mm</strong> — consider whether irrigation costs should be added to your per-acre cost calculation in the Dashboard.</span>
                </div>
              )}
              {stats.frostDays > 0 && (
                <div className="flex gap-2">
                  <span className="text-blue-500 shrink-0">▸</span>
                  <span><strong className="text-foreground">{stats.frostDays} frost events this month</strong> — late frosts can reduce winter wheat and canola yields. Lower your bu/ac estimate in the By Acres input if conditions were severe.</span>
                </div>
              )}
              {stats.totalGDD > 0 && (
                <div className="flex gap-2">
                  <span className="text-emerald-500 shrink-0">▸</span>
                  <span><strong className="text-foreground">{Math.round(stats.totalGDD)} growing degree days</strong> accumulated in the past 30 days. Normal Ontario spring: ~150–200 GDD/month for grain crops.</span>
                </div>
              )}
              {stats.yieldImpact === 0 && (
                <div className="flex gap-2">
                  <span className="text-emerald-500 shrink-0">▸</span>
                  <span><strong className="text-foreground">Conditions look favourable</strong> — no significant weather stress detected. Use your normal yield estimate with confidence.</span>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
