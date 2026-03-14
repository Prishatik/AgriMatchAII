import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import { Tractor, TrendingUp, ShieldAlert, Leaf } from 'lucide-react';

import { useGetCommodityPrice, useGetOntarioCities, useCalculateProfitability, OntarioCity, CityResult } from '@workspace/api-client-react';
import { useAiAdviceStream } from '@/hooks/use-ai-advice';
import { cn } from '@/lib/utils';
import { OntarioMap } from '@/components/OntarioMap';
import { CityDetailPanel } from '@/components/CityDetailPanel';
import { AiAdvicePanel } from '@/components/AiAdvicePanel';

const calculateSchema = z.object({
  crop: z.string().min(1, "Please select a crop"),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
  fuelCostPerMile: z.coerce.number().min(0.01, "Enter valid fuel cost"),
  laborCostPerBushel: z.coerce.number().min(0, "Labor cost cannot be negative"),
});

type CalculateFormValues = z.infer<typeof calculateSchema>;

const CROPS = ["Wheat", "Corn", "Soybeans", "Rice", "Cotton"];

export default function Dashboard() {
  const [selectedCity, setSelectedCity] = useState<OntarioCity | null>(null);
  const [selectedResult, setSelectedResult] = useState<CityResult | undefined>(undefined);
  const [hasCalculated, setHasCalculated] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<CalculateFormValues>({
    resolver: zodResolver(calculateSchema),
    defaultValues: {
      crop: "Wheat",
      quantity: 5000,
      fuelCostPerMile: 4.50,
      laborCostPerBushel: 0.12,
    }
  });

  const selectedCrop = watch("crop");
  const formQuantity = watch("quantity");
  const formFuelCost = watch("fuelCostPerMile");
  const formLaborCost = watch("laborCostPerBushel");

  const { data: commodityData, isLoading: isPriceLoading } = useGetCommodityPrice(
    { crop: selectedCrop.toLowerCase() },
    { query: { enabled: !!selectedCrop } }
  );

  const { data: cities = [] } = useGetOntarioCities(undefined, { query: { enabled: true } });

  const calculateMutation = useCalculateProfitability();
  const aiAdvice = useAiAdviceStream();

  const onSubmit = (data: CalculateFormValues) => {
    if (!commodityData) return;
    calculateMutation.mutate({
      data: {
        crop: data.crop.toLowerCase(),
        quantity: data.quantity,
        fuelCostPerMile: data.fuelCostPerMile,
        laborCostPerBushel: data.laborCostPerBushel,
        marketPrice: commodityData.price,
      }
    }, {
      onSuccess: (resp) => {
        setHasCalculated(true);
        if (selectedCity) {
          const updated = resp.results.find(r => r.city.id === selectedCity.id);
          if (updated) setSelectedResult(updated);
        }
      }
    });
  };

  const handleGetAdvice = () => {
    if (!calculateMutation.data || !commodityData || !selectedCity) return;
    aiAdvice.getAdvice({
      crop: selectedCrop,
      quantity: formQuantity,
      marketPrice: commodityData.price,
      results: calculateMutation.data.results,
      systemContext: `Selected city: ${selectedCity.name}. Harvest recommendation for this city: ${selectedResult?.harvestRecommendation ?? 'unknown'}. Explain profit vs weather tradeoffs.`
    });
  };

  const onCityClick = (city: OntarioCity, result?: CityResult) => {
    setSelectedCity(city);
    setSelectedResult(result);
  };

  const resultsMap = calculateMutation.data?.results;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">

      {/* LEFT SIDEBAR */}
      <aside className="w-[310px] shrink-0 border-r border-border/50 bg-card/50 backdrop-blur flex flex-col z-10 shadow-2xl overflow-y-auto">

        {/* Branding */}
        <div className="p-5 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center shadow-lg shadow-primary/20">
              <Leaf className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold text-foreground leading-tight">AgriMatch <span className="text-primary">AI</span></h1>
              <p className="text-[10px] font-bold text-muted-foreground tracking-widest uppercase">Ontario Command</p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-6 flex-1">

          {/* Calculator */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
              <Tractor className="w-4 h-4" /> True-Profit Calculator
            </h3>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Crop Type</label>
                <select
                  {...register("crop")}
                  className="w-full px-3 py-2.5 rounded-lg bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none text-sm"
                >
                  {CROPS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground flex justify-between">
                  Quantity <span className="text-muted-foreground font-normal">Bushels</span>
                </label>
                <input
                  type="number"
                  {...register("quantity")}
                  className="w-full px-3 py-2.5 rounded-lg bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none text-sm"
                  placeholder="5000"
                />
                {errors.quantity && <p className="text-[10px] text-destructive">{errors.quantity.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground flex justify-between">
                  Fuel Cost <span className="text-muted-foreground font-normal">$/Mile</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  {...register("fuelCostPerMile")}
                  className="w-full px-3 py-2.5 rounded-lg bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none text-sm"
                  placeholder="4.50"
                />
                {errors.fuelCostPerMile && <p className="text-[10px] text-destructive">{errors.fuelCostPerMile.message}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground flex justify-between">
                  Labor Cost <span className="text-muted-foreground font-normal">$/Bushel</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  {...register("laborCostPerBushel")}
                  className="w-full px-3 py-2.5 rounded-lg bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none text-sm"
                  placeholder="0.12"
                />
                {errors.laborCostPerBushel && <p className="text-[10px] text-destructive">{errors.laborCostPerBushel.message}</p>}
                <p className="text-[10px] text-muted-foreground">Harvest + handling per bushel</p>
              </div>

              <button
                type="submit"
                disabled={calculateMutation.isPending || isPriceLoading}
                className="w-full py-3 mt-1 rounded-lg font-bold text-white bg-gradient-to-r from-primary to-emerald-500 shadow-lg shadow-primary/25 hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
              >
                {calculateMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Analyzing...
                  </span>
                ) : "Analyze Ontario Market"}
              </button>
            </form>
          </section>

          {/* Live Market Price */}
          <section className="bg-background rounded-2xl p-4 border border-border">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <TrendingUp className="w-3 h-3" /> Yahoo Finance Live
              </h3>
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                LIVE
              </div>
            </div>

            {isPriceLoading ? (
              <div className="animate-pulse space-y-2">
                <div className="h-8 bg-muted rounded w-1/2" />
                <div className="h-4 bg-muted rounded w-1/3" />
              </div>
            ) : commodityData ? (
              <div>
                <div className="flex items-end gap-2 mb-1">
                  <span className="text-3xl font-display font-bold text-foreground">
                    ${commodityData.price.toFixed(2)}
                  </span>
                  <span className="text-sm text-muted-foreground pb-1 font-medium">/ {commodityData.unit}</span>
                </div>
                <div className={cn(
                  "inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded",
                  commodityData.change >= 0 ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                )}>
                  {commodityData.change >= 0 ? "+" : ""}{commodityData.change.toFixed(2)} ({commodityData.changePercent.toFixed(2)}%)
                </div>
              </div>
            ) : null}
          </section>
        </div>

        {/* Map Legend */}
        <div className="p-5 border-t border-border/50 bg-secondary/10 mt-auto">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-3">Profit Score Legend</h4>
          <div className="space-y-2 text-xs">
            <div className="h-3 rounded-full w-full" style={{ background: 'linear-gradient(to right, #ef4444, #f97316, #eab308, #84cc16, #22c55e)' }} />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>0 — Poor</span>
              <span>50 — Fair</span>
              <span>100 — Excellent</span>
            </div>
            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border/50">
              <span className="w-4 h-4 rounded-full border-2 border-amber-500 border-dashed animate-pulse" />
              <span className="flex items-center gap-1"><ShieldAlert className="w-3 h-3 text-amber-500" /> Travel Alert</span>
            </div>
          </div>
        </div>
      </aside>

      {/* CENTER: MAP */}
      <main className="flex-1 relative z-0">
        <OntarioMap
          cities={cities}
          results={resultsMap}
          onCityClick={onCityClick}
          selectedCityId={selectedCity?.id}
        />

        {/* AI Advice overlay at bottom */}
        <AnimatePresence>
          {(aiAdvice.text || aiAdvice.isStreaming) && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              className="absolute bottom-6 left-6 right-6 z-[400] max-w-3xl"
            >
              <AiAdvicePanel
                text={aiAdvice.text}
                isStreaming={aiAdvice.isStreaming}
                recommendedAction={aiAdvice.recommendedAction}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* RIGHT PANEL */}
      <AnimatePresence>
        {selectedCity && (
          <CityDetailPanel
            city={selectedCity}
            result={selectedResult}
            quantity={formQuantity}
            marketPrice={commodityData?.price ?? 0}
            fuelCostPerMile={formFuelCost}
            laborCostPerBushel={formLaborCost}
            onClose={() => { setSelectedCity(null); setSelectedResult(undefined); }}
            onGetAdvice={handleGetAdvice}
            isAdviceLoading={aiAdvice.isStreaming}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
