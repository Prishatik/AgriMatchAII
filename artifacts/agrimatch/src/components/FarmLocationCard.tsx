import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Search, Loader2, CalendarCheck, Thermometer, Droplets, Wind, CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ForecastDay {
  date: string;
  label: string;
  tempMax: number;
  tempMin: number;
  precipitation: number;
  windMax: number;
  condition: string;
  score: number;
}

interface FarmLocation {
  lat: number;
  lng: number;
  displayName: string;
}

interface FarmForecast {
  days: ForecastDay[];
  bestDay: { date: string; label: string; reason: string } | null;
}

interface FarmLocationCardProps {
  onLocationSet: (loc: FarmLocation) => void;
  farmLocation: FarmLocation | null;
}

const CONDITION_ICON: Record<string, string> = {
  Clear: '☀️',
  'Partly Cloudy': '⛅',
  Fog: '🌫️',
  Drizzle: '🌦️',
  Rain: '🌧️',
  Snow: '❄️',
  Thunderstorm: '⛈️',
};

export function FarmLocationCard({ onLocationSet, farmLocation }: FarmLocationCardProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forecast, setForecast] = useState<FarmForecast | null>(null);
  const [loadingForecast, setLoadingForecast] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleLocate = async () => {
    const query = input.trim() || 'Guelph Ontario';
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/agrimatch/geocode?address=${encodeURIComponent(query)}`);
      if (!resp.ok) throw new Error('Location not found — try an address like "456 Concession Rd, Woodstock, ON"');
      const loc: FarmLocation = await resp.json();
      onLocationSet(loc);
      setInput(loc.displayName);

      setLoadingForecast(true);
      try {
        const fr = await fetch(`/api/agrimatch/farm-forecast?lat=${loc.lat}&lng=${loc.lng}`);
        if (fr.ok) {
          const fd: FarmForecast = await fr.json();
          setForecast(fd);
        }
      } finally {
        setLoadingForecast(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Geocode failed');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleLocate();
  };

  return (
    <section className="space-y-2">
      <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <MapPin className="w-3.5 h-3.5 text-primary" /> Farm Location
      </h3>

      <div className="flex gap-1.5">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={e => { setInput(e.target.value); setError(null); }}
          onKeyDown={handleKeyDown}
          placeholder="Your farm address (e.g. 456 Concession Rd, Woodstock, ON)"
          className="flex-1 px-3 py-2 rounded-lg bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none text-xs"
        />
        <button
          onClick={handleLocate}
          disabled={loading}
          className="px-3 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 transition-all disabled:opacity-60 flex items-center gap-1 text-xs font-medium shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          {loading ? '' : 'Locate'}
        </button>
      </div>

      <p className="text-[9px] text-muted-foreground">Enter a city name or full street address for precise distances</p>

      {error && (
        <p className="text-[10px] text-destructive flex items-center gap-1">
          <XCircle className="w-3 h-3" /> {error}
        </p>
      )}

      {farmLocation && (
        <div className="flex items-center gap-1.5 text-[10px] text-emerald-500 font-medium">
          <CheckCircle2 className="w-3 h-3" />
          <span>{farmLocation.displayName} — run analysis for updated distances</span>
        </div>
      )}

      <AnimatePresence>
        {loadingForecast && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[10px] text-muted-foreground flex items-center gap-1.5">
            <Loader2 className="w-3 h-3 animate-spin" /> Loading 7-day harvest forecast...
          </motion.div>
        )}

        {forecast && forecast.bestDay && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-3 space-y-2"
          >
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-500">Best Harvest Window</p>
                <p className="text-sm font-bold text-foreground">{forecast.bestDay.label}</p>
                <p className="text-[10px] text-muted-foreground">{forecast.bestDay.reason}</p>
              </div>
            </div>

            {forecast.days.length > 0 && (
              <div className="grid grid-cols-7 gap-0.5 pt-1 border-t border-border/40">
                {forecast.days.map((day) => {
                  const isBest = day.date === forecast.bestDay?.date;
                  return (
                    <div
                      key={day.date}
                      className={cn(
                        "flex flex-col items-center gap-0.5 rounded-lg p-1 text-center",
                        isBest ? "bg-emerald-500/15 border border-emerald-500/40" : "bg-secondary/30"
                      )}
                    >
                      <span className="text-[8px] font-bold text-muted-foreground">{day.label}</span>
                      <span className="text-[11px]">{CONDITION_ICON[day.condition] ?? '🌤️'}</span>
                      <span className="text-[8px] font-medium text-foreground">{Math.round(day.tempMax)}°</span>
                      <div className="flex items-center gap-0.5">
                        <Droplets className="w-2 h-2 text-sky-400" />
                        <span className="text-[7px] text-muted-foreground">{day.precipitation.toFixed(0)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-border/40">
              {forecast.days[0] && (
                <>
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Thermometer className="w-3 h-3 text-orange-400" />
                    <span>Today: {Math.round(forecast.days[0].tempMax)}°/{Math.round(forecast.days[0].tempMin)}°C</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Wind className="w-3 h-3 text-blue-400" />
                    <span>{forecast.days[0].windMax} km/h wind</span>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
