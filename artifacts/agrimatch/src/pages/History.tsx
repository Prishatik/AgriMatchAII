import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, TrendingUp, TrendingDown, Trash2, ChevronDown, ChevronUp, Wheat, MapPin, DollarSign, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

const HISTORY_KEY = 'agrimatch_history';
const MAX_ENTRIES = 50;

export interface HistoryEntry {
  id: string;
  timestamp: number;
  crop: string;
  inputMode: 'acres' | 'bushels';
  acres?: number;
  yieldPerAcre?: number;
  costPerAcre?: number;
  directBushels?: number;
  directTotalCost?: number;
  quantity: number;
  marketPrice: number;
  laborCostPerBushel: number;
  totalProductionCostDollars: number;
  fuelCostPerMile: number;
  topCity: string;
  topScore: number;
  topNetRevenue: number;
  topDistanceMiles: number;
  totalNetRevenue: number;
  results: Array<{ cityName: string; score: number; netRevenue: number; distanceMiles: number; recommendation: string }>;
}

export function saveHistoryEntry(entry: Omit<HistoryEntry, 'id'>) {
  try {
    const existing: HistoryEntry[] = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    const newEntry: HistoryEntry = { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
    const updated = [newEntry, ...existing].slice(0, MAX_ENTRIES);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch { /* ignore */ }
}

function loadHistory(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch { return []; }
}

function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
}

const CROP_EMOJI: Record<string, string> = {
  wheat: '🌾', corn: '🌽', soybeans: '🫘', oats: '🌿',
  canola: '🌼', 'spring wheat': 'spring_wheat', rice: '🍚', cotton: '☁️',
};

function cropEmoji(crop: string) {
  return CROP_EMOJI[crop.toLowerCase()] || '🌾';
}

function fmtDate(ts: number) {
  return new Date(ts).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function fmtAgo(ts: number) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function ScoreBar({ score }: { score: number }) {
  const color = score >= 80 ? 'bg-emerald-500' : score >= 60 ? 'bg-lime-500' : score >= 40 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${score}%` }} />
      </div>
      <span className="text-[11px] font-bold tabular-nums w-5 text-right">{score}</span>
    </div>
  );
}

function EntryCard({ entry, onDelete }: { entry: HistoryEntry; onDelete: () => void }) {
  const [expanded, setExpanded] = useState(false);

  const profitPerBu = entry.marketPrice - entry.laborCostPerBushel;
  const totalProfit = profitPerBu * entry.quantity;
  const isProfitable = profitPerBu >= 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="bg-card border border-border rounded-xl overflow-hidden"
    >
      {/* Header */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-xl shrink-0">
              {cropEmoji(entry.crop)}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-foreground capitalize">{entry.crop}</h3>
                <span className={cn(
                  "text-[10px] font-bold px-2 py-0.5 rounded-full",
                  isProfitable ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"
                )}>
                  {isProfitable ? '+' : ''}${profitPerBu.toFixed(2)}/bu
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-muted-foreground flex-wrap">
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{fmtAgo(entry.timestamp)}</span>
                <span>·</span>
                <span>{fmtDate(entry.timestamp)}</span>
              </div>
            </div>
          </div>
          <button onClick={onDelete} className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Key metrics row */}
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-lg bg-secondary/40 p-2">
            <div className="text-[10px] text-muted-foreground mb-0.5">Market price</div>
            <div className="text-sm font-bold">${entry.marketPrice.toFixed(2)}<span className="text-[10px] font-normal text-muted-foreground">/bu</span></div>
          </div>
          <div className="rounded-lg bg-secondary/40 p-2">
            <div className="text-[10px] text-muted-foreground mb-0.5">Quantity</div>
            <div className="text-sm font-bold">{entry.quantity.toLocaleString()}<span className="text-[10px] font-normal text-muted-foreground"> bu</span></div>
          </div>
          <div className="rounded-lg bg-secondary/40 p-2">
            <div className="text-[10px] text-muted-foreground mb-0.5">Best buyer</div>
            <div className="text-sm font-bold truncate">{entry.topCity}</div>
          </div>
          <div className={cn("rounded-lg p-2", isProfitable ? "bg-emerald-500/10" : "bg-red-500/10")}>
            <div className="text-[10px] text-muted-foreground mb-0.5">Est. profit</div>
            <div className={cn("text-sm font-bold", isProfitable ? "text-emerald-600" : "text-red-600")}>
              {isProfitable ? '+' : ''}${Math.abs(totalProfit).toLocaleString('en-CA', { maximumFractionDigits: 0 })}
            </div>
          </div>
        </div>

        {/* Input mode summary */}
        <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
          {entry.inputMode === 'acres' ? (
            <span>{entry.acres} ac × {entry.yieldPerAcre} bu/ac · ${entry.costPerAcre}/ac</span>
          ) : (
            <span>{entry.quantity.toLocaleString()} bu · ${entry.totalProductionCostDollars?.toLocaleString() ?? '—'} total cost</span>
          )}
          <span>· {entry.fuelCostPerMile}$/mi</span>
        </div>

        {/* Top city score */}
        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-muted-foreground flex items-center gap-1"><MapPin className="w-3 h-3" />{entry.topCity}</span>
            <span className="text-muted-foreground">{entry.topDistanceMiles} mi · Net ${entry.topNetRevenue.toLocaleString('en-CA', { maximumFractionDigits: 0 })}</span>
          </div>
          <ScoreBar score={entry.topScore} />
        </div>

        {/* Expand toggle */}
        <button
          onClick={() => setExpanded(v => !v)}
          className="mt-3 w-full flex items-center justify-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors py-1"
        >
          {expanded ? <><ChevronUp className="w-3 h-3" />Hide all buyers</> : <><ChevronDown className="w-3 h-3" />See all {entry.results?.length ?? 0} buyers</>}
        </button>
      </div>

      {/* Expanded buyer breakdown */}
      <AnimatePresence>
        {expanded && entry.results && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-border overflow-hidden"
          >
            <div className="p-3 space-y-1.5 max-h-64 overflow-y-auto">
              {entry.results.map((r, i) => (
                <div key={r.cityName} className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground w-4 shrink-0">#{i + 1}</span>
                  <span className="text-xs font-medium truncate flex-1">{r.cityName}</span>
                  <span className="text-[10px] text-muted-foreground shrink-0">{r.distanceMiles} mi</span>
                  <div className="w-20 shrink-0">
                    <ScoreBar score={r.score} />
                  </div>
                  <span className="text-[11px] font-bold shrink-0 w-16 text-right">
                    ${r.netRevenue.toLocaleString('en-CA', { maximumFractionDigits: 0 })}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function History() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    setEntries(loadHistory());
    const onStorage = (e: StorageEvent) => {
      if (e.key === HISTORY_KEY) setEntries(loadHistory());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const deleteEntry = (id: string) => {
    const updated = entries.filter(e => e.id !== id);
    setEntries(updated);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  };

  const handleClearAll = () => {
    clearHistory();
    setEntries([]);
    setShowClearConfirm(false);
  };

  const totalAnalyses = entries.length;
  const avgPrice = entries.length > 0 ? entries.reduce((s, e) => s + e.marketPrice, 0) / entries.length : 0;
  const bestProfit = entries.length > 0 ? Math.max(...entries.map(e => (e.marketPrice - e.laborCostPerBushel) * e.quantity)) : 0;

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Clock className="w-5 h-5 text-primary" />
              <h1 className="text-xl font-display font-bold text-foreground">Decision History</h1>
            </div>
            <p className="text-sm text-muted-foreground">Every profitability analysis you've run — track how market prices moved after your decisions</p>
          </div>
          {entries.length > 0 && (
            <div className="shrink-0">
              {showClearConfirm ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Clear all?</span>
                  <button onClick={handleClearAll} className="text-xs font-bold text-red-500 hover:text-red-600">Yes, clear</button>
                  <button onClick={() => setShowClearConfirm(false)} className="text-xs text-muted-foreground hover:text-foreground">Cancel</button>
                </div>
              ) : (
                <button onClick={() => setShowClearConfirm(true)} className="text-xs text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1">
                  <Trash2 className="w-3 h-3" /> Clear all
                </button>
              )}
            </div>
          )}
        </div>

        {/* Summary stats */}
        {entries.length > 0 && (
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-card border border-border p-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1.5"><RefreshCw className="w-3 h-3" />Analyses run</div>
              <div className="text-2xl font-display font-bold text-foreground">{totalAnalyses}</div>
            </div>
            <div className="rounded-xl bg-card border border-border p-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1.5"><DollarSign className="w-3 h-3" />Avg market price</div>
              <div className="text-2xl font-display font-bold text-foreground">${avgPrice.toFixed(2)}<span className="text-sm font-normal">/bu</span></div>
            </div>
            <div className="rounded-xl bg-card border border-border p-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1.5">
                {bestProfit >= 0 ? <TrendingUp className="w-3 h-3 text-emerald-500" /> : <TrendingDown className="w-3 h-3 text-red-500" />}
                Best profit seen
              </div>
              <div className={cn("text-2xl font-display font-bold", bestProfit >= 0 ? "text-emerald-600" : "text-red-600")}>
                ${Math.abs(bestProfit).toLocaleString('en-CA', { maximumFractionDigits: 0 })}
              </div>
            </div>
          </div>
        )}

        {/* Entries list */}
        {entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-4">
              <Clock className="w-7 h-7 text-muted-foreground" />
            </div>
            <h2 className="text-base font-bold text-foreground mb-2">No analyses yet</h2>
            <p className="text-sm text-muted-foreground max-w-xs">Run a profitability calculation on the Dashboard — every analysis is saved here automatically so you can track how conditions change over time.</p>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {entries.map(entry => (
              <EntryCard key={entry.id} entry={entry} onDelete={() => deleteEntry(entry.id)} />
            ))}
          </AnimatePresence>
        )}

      </div>
    </div>
  );
}
