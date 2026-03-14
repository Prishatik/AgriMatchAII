import React, { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, TrendingDown, RefreshCw, Activity, Sparkles, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CropPrice {
  crop: string;
  symbol: string;
  price: number;
  unit: string;
  change: number;
  changePercent: number;
  lastUpdated: string;
  emoji?: string;
  description?: string;
}

const CROP_META: Record<string, { emoji: string; color: string; bg: string; desc: string; displayName: string }> = {
  wheat:        { emoji: '🌾', color: 'text-amber-500',  bg: 'bg-amber-500/10',  desc: 'Hard red winter wheat futures (CBOT)', displayName: 'Wheat' },
  corn:         { emoji: '🌽', color: 'text-yellow-500', bg: 'bg-yellow-500/10', desc: 'Corn futures (CBOT)',                    displayName: 'Corn' },
  soybeans:     { emoji: '🫘', color: 'text-green-500',  bg: 'bg-green-500/10',  desc: 'Soybean futures (CBOT)',               displayName: 'Soybeans' },
  oats:         { emoji: '🌿', color: 'text-teal-500',   bg: 'bg-teal-500/10',   desc: 'Oat futures (CBOT)',                   displayName: 'Oats' },
  canola:       { emoji: '🌼', color: 'text-yellow-600', bg: 'bg-yellow-600/10', desc: 'Canola futures (ICE Canada) · est.',   displayName: 'Canola' },
  spring_wheat: { emoji: '🌱', color: 'text-lime-500',   bg: 'bg-lime-500/10',   desc: 'Hard Red Spring Wheat (KCBT)',         displayName: 'Spring Wheat' },
  rice:         { emoji: '🍚', color: 'text-orange-400', bg: 'bg-orange-400/10', desc: 'Rough rice futures (CBOT)',            displayName: 'Rice' },
  cotton:       { emoji: '☁️', color: 'text-blue-400',   bg: 'bg-blue-400/10',   desc: 'Cotton #2 futures (ICE)',             displayName: 'Cotton' },
};

const ONTARIO_PREMIUM = 0.22;
const TRANSPORT_EST = 0.09;

function seededSparkline(crop: string, currentPrice: number, changePercent: number): number[] {
  const seed = crop.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const rand = (i: number) => { const x = Math.sin(seed + i) * 10000; return x - Math.floor(x); };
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
  const w = 100; const h = 32;
  const pts = points.map((v, i) => `${(i / (points.length - 1)) * w},${h - ((v - min) / range) * h}`).join(' ');
  const color = positive ? '#22c55e' : '#ef4444';
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-8" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function renderMarkdown(text: string) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n\n/g, '</p><p class="mt-3">')
    .replace(/\n/g, '<br/>');
}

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

  const { data: priceHistory } = useQuery<Record<string, Array<{ date: string; close: number }>>>({
    queryKey: ['all-price-history'],
    queryFn: async () => {
      const res = await fetch('/api/agrimatch/all-price-history');
      if (!res.ok) throw new Error('Failed');
      return res.json();
    },
    staleTime: 10 * 60 * 1000,
  });

  const sparklines = useMemo(() => {
    if (!prices) return {};
    return Object.fromEntries(prices.map(p => {
      const hist = priceHistory?.[p.crop];
      if (hist && hist.length >= 5) {
        return [p.crop, hist.map(h => h.close)];
      }
      return [p.crop, seededSparkline(p.crop, p.price, p.changePercent)];
    }));
  }, [prices, priceHistory]);

  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiDone, setAiDone] = useState(false);
  const readerRef = useRef<ReadableStreamDefaultReader | null>(null);

  async function runAiAnalysis() {
    if (!prices?.length) return;
    setAiText('');
    setAiError('');
    setAiDone(false);
    setAiLoading(true);

    try {
      const resp = await fetch('/api/agrimatch/market-intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prices }),
      });
      if (!resp.ok || !resp.body) throw new Error('Request failed');

      const reader = resp.body.getReader();
      readerRef.current = reader;
      const decoder = new TextDecoder();
      let buf = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const json = JSON.parse(line.slice(6));
            if (json.done) { setAiDone(true); break; }
            if (json.error) { setAiError(json.error); break; }
            if (json.content) setAiText(prev => prev + json.content);
          } catch { /* ignore parse errors */ }
        }
      }
    } catch (e: any) {
      setAiError(e?.message ?? 'Analysis failed');
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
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

      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-semibold text-emerald-500">LIVE PRICES</span>
          <span className="text-[10px] text-muted-foreground">
            {prices?.[0]?.lastUpdated ? new Date(prices[0].lastUpdated).toLocaleTimeString() : 'loading...'}
          </span>
          <span className="ml-auto text-[10px] text-muted-foreground">{prices?.length ?? 0} commodities tracked</span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[...Array(8)].map((_, i) => <div key={i} className="rounded-2xl border border-border bg-card h-56 animate-pulse" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {prices?.map((cp, idx) => {
              const meta = CROP_META[cp.crop] ?? { emoji: cp.emoji ?? '📦', color: 'text-primary', bg: 'bg-primary/10', desc: cp.description ?? '', displayName: cp.crop };
              const positive = cp.changePercent >= 0;
              const ontarioEst = cp.price + ONTARIO_PREMIUM - TRANSPORT_EST;
              const pts = sparklines[cp.crop] ?? [];
              const strong = Math.abs(cp.changePercent) > 1;

              return (
                <motion.div
                  key={cp.crop}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/30 hover:shadow-sm transition-all"
                >
                  {/* Color accent top bar */}
                  <div className={cn("h-0.5 w-full", positive ? "bg-emerald-500" : "bg-red-400")} />

                  <div className="p-5 space-y-4">
                    {/* Top row */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0", meta.bg)}>
                          {meta.emoji}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-foreground">{meta.displayName}</h3>
                          <p className="text-[10px] text-muted-foreground font-mono">{cp.symbol}</p>
                        </div>
                      </div>
                      <div className={cn(
                        "flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg shrink-0",
                        positive ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                      )}>
                        {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {positive ? '+' : ''}{cp.changePercent.toFixed(2)}%
                      </div>
                    </div>

                    {/* Price */}
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-black text-foreground tabular-nums">${cp.price.toFixed(2)}</span>
                        <span className="text-sm text-muted-foreground">/{cp.unit}</span>
                      </div>
                      <div className={cn("text-xs font-medium mt-0.5", positive ? "text-emerald-500" : "text-red-500")}>
                        {positive ? '+' : ''}${cp.change.toFixed(4)} today
                      </div>
                    </div>

                    {/* Sparkline */}
                    {pts.length > 0 && (
                      <div>
                        <Sparkline points={pts} positive={positive} />
                        <div className="flex justify-between text-[9px] text-muted-foreground mt-1">
                          <span>30 days ago</span><span>Today</span>
                        </div>
                      </div>
                    )}

                    {/* Ontario estimate */}
                    <div className="rounded-xl bg-secondary/40 border border-border/60 p-3 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-muted-foreground font-medium">Est. Ontario farm-gate</p>
                        <p className="text-sm font-bold text-primary">${ontarioEst.toFixed(2)}/{cp.unit}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-muted-foreground">Premium incl.</p>
                        <p className="text-[10px] text-muted-foreground">+${ONTARIO_PREMIUM}/bu · −${TRANSPORT_EST}/bu</p>
                      </div>
                    </div>

                    {/* Signal chip */}
                    <div className={cn(
                      "text-[10px] font-semibold px-2.5 py-1 rounded-full inline-flex items-center gap-1",
                      positive && strong ? "bg-emerald-500/10 text-emerald-600" :
                      positive ? "bg-yellow-500/10 text-yellow-600" :
                      strong ? "bg-red-500/10 text-red-600" :
                      "bg-orange-500/10 text-orange-600"
                    )}>
                      <span>{positive && strong ? "🟢" : positive ? "🟡" : strong ? "🔴" : "🟠"}</span>
                      {positive && strong ? "Strong uptrend" : positive ? "Mild uptick" : strong ? "Notable decline" : "Mild dip"}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* AI Market Intelligence */}
        {prices && (
          <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-emerald-500/5 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/15 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">AI Market Intelligence</h3>
                  <p className="text-[11px] text-muted-foreground">GPT-5.2 analysis of today's prices for Ontario farmers</p>
                </div>
              </div>
              <button
                onClick={runAiAnalysis}
                disabled={aiLoading}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-colors disabled:opacity-60 disabled:cursor-not-allowed shadow-sm shadow-primary/20"
              >
                {aiLoading ? (
                  <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Analyzing...</>
                ) : (
                  <><Sparkles className="w-3.5 h-3.5" /> {aiText ? 'Regenerate' : 'Generate Analysis'}</>
                )}
              </button>
            </div>

            <AnimatePresence>
              {(aiText || aiLoading) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="rounded-xl bg-card/80 border border-border p-4 text-sm text-foreground leading-relaxed">
                    {aiLoading && !aiText && (
                      <div className="flex items-center gap-2 text-muted-foreground text-xs">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Reading live prices and generating insights...
                      </div>
                    )}
                    {aiText && (
                      <p
                        className="text-sm leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(aiText) + (aiLoading ? '<span class="inline-block w-1 h-4 bg-primary animate-pulse ml-0.5 align-middle" />' : '') }}
                      />
                    )}
                    {aiError && (
                      <p className="text-red-500 text-xs">{aiError}</p>
                    )}
                    {aiDone && (
                      <p className="text-[10px] text-muted-foreground mt-3 pt-3 border-t border-border">
                        Generated {new Date().toLocaleTimeString()} · Based on live Yahoo Finance data · Not financial advice
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {!aiText && !aiLoading && (
              <p className="text-xs text-muted-foreground">
                Click "Generate Analysis" to get a GPT-5.2 market briefing — what's moving prices, your best opportunity, key risks, and a concrete action for this week.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
