import React from 'react';
import { motion } from 'framer-motion';
import { X, MapPin, TrendingUp, AlertCircle, DollarSign, Activity } from 'lucide-react';
import { CityResult, OntarioCity } from '@workspace/api-client-react';
import { ScoreGauge } from './ScoreGauge';
import { WeatherBadge } from './WeatherBadge';

interface CityDetailPanelProps {
  city: OntarioCity;
  result?: CityResult;
  onClose: () => void;
  onGetAdvice: () => void;
  isAdviceLoading: boolean;
}

export function CityDetailPanel({ city, result, onClose, onGetAdvice, isAdviceLoading }: CityDetailPanelProps) {
  return (
    <motion.div
      initial={{ x: '100%', opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0 }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="absolute right-0 top-0 bottom-0 w-[360px] bg-card border-l border-border shadow-2xl z-[500] flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between p-5 border-b border-border/50 bg-secondary/10">
        <div>
          <h2 className="text-2xl font-display font-bold text-foreground leading-none">{city.name}</h2>
          <div className="flex items-center gap-1.5 mt-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-primary/10 text-primary">
              <MapPin className="w-3 h-3 mr-1" />
              {city.region}
            </span>
          </div>
        </div>
        <button 
          onClick={onClose}
          className="p-2 rounded-full hover:bg-muted text-muted-foreground transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        
        {/* Weather Card */}
        {city.weather && (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Local Weather</h3>
            <WeatherBadge weather={city.weather} />
          </section>
        )}

        {/* Profitability Score */}
        {result && (
          <section className="flex flex-col items-center justify-center p-6 bg-secondary/20 rounded-2xl border border-border/50">
            <ScoreGauge score={result.profitabilityScore} />
            <div className="mt-4 text-center">
              <div className="text-lg font-display font-bold">{result.scoreLabel}</div>
              <div className="text-sm text-muted-foreground mt-1">{result.recommendedAction}</div>
            </div>
          </section>
        )}

        {/* Breakdown Table */}
        {result ? (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1">
              <DollarSign className="w-4 h-4" /> Financial Breakdown
            </h3>
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="p-3 border-b border-border/50 flex justify-between text-sm">
                <span className="text-muted-foreground">Market Price</span>
                <span className="font-medium">${city.marketPrice?.toFixed(2) || '0.00'}/bu</span>
              </div>
              <div className="p-3 border-b border-border/50 flex justify-between text-sm">
                <span className="text-muted-foreground">Local Premium</span>
                <span className="font-medium text-emerald-500">+{city.premium ? `$${city.premium.toFixed(2)}` : '$0.00'}/bu</span>
              </div>
              <div className="p-3 border-b border-border/50 flex justify-between text-sm bg-secondary/10">
                <span className="font-medium">Effective Price</span>
                <span className="font-bold">${result.effectivePrice.toFixed(2)}/bu</span>
              </div>
              <div className="p-3 border-b border-border/50 flex justify-between text-sm text-red-400">
                <span>Transport Cost</span>
                <span>-${result.transportCost.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
              </div>
              <div className="p-3 border-b border-border/50 flex justify-between text-sm text-red-400">
                <span>Silo Fees</span>
                <span>-${result.siloFees.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
              </div>
              <div className="p-4 bg-primary/5 flex justify-between items-center">
                <span className="font-bold text-foreground">Net Revenue</span>
                <span className="text-xl font-display font-bold text-primary">
                  ${result.netRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>
          </section>
        ) : (
           <section>
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-amber-700 dark:text-amber-500">Calculate to view breakdown</h4>
                <p className="text-xs text-amber-600/80 dark:text-amber-400/80 mt-1">Enter your crop and quantity on the left to see accurate net revenue for {city.name}.</p>
              </div>
            </div>
           </section>
        )}

        {/* Demand Indicators */}
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1">
            <Activity className="w-4 h-4" /> Market Demand
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <span className="text-muted-foreground">Demand Level</span>
                <span className="font-medium capitalize">{city.demandLevel}</span>
              </div>
              <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full ${city.demandScore >= 70 ? 'bg-emerald-500' : city.demandScore >= 40 ? 'bg-amber-500' : 'bg-red-500'}`} 
                  style={{ width: `${city.demandScore}%` }}
                />
              </div>
            </div>
            
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Population Base</span>
              <span className="font-medium">{city.population.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Wait Time</span>
              <span className="font-medium">{city.waitTimeHours} hrs</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Distance</span>
              <span className="font-medium">{city.distanceMiles} miles</span>
            </div>
          </div>
        </section>

      </div>
      
      {/* Footer CTA */}
      {result && (
        <div className="p-5 border-t border-border/50 bg-card">
          <button 
            onClick={onGetAdvice}
            disabled={isAdviceLoading}
            className="w-full py-3.5 rounded-xl font-semibold text-white bg-foreground hover:bg-foreground/90 shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isAdviceLoading ? (
              <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Analyzing...</span>
            ) : (
              "Get AI Strategy Advice"
            )}
          </button>
        </div>
      )}
    </motion.div>
  );
}
