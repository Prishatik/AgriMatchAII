import React, { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import { Tractor, TrendingUp, ShieldAlert, Leaf, Wheat, ToggleLeft, ToggleRight } from 'lucide-react';

import { useGetCommodityPrice, useGetOntarioCities, useCalculateProfitability, OntarioCity, CityResult } from '@workspace/api-client-react';
import { useAiAdviceStream } from '@/hooks/use-ai-advice';
import { cn } from '@/lib/utils';
import { OntarioMap } from '@/components/OntarioMap';
import { CityDetailPanel } from '@/components/CityDetailPanel';
import { AiAdvicePanel } from '@/components/AiAdvicePanel';
import { FarmLocationCard } from '@/components/FarmLocationCard';
import { ChatDrawer } from '@/components/ChatDrawer';

interface FarmLocation {
  lat: number;
  lng: number;
  displayName: string;
}

const calculateSchema = z.object({
  crop: z.string().min(1, "Please select a crop"),
  fuelCostPerMile: z.coerce.number().min(0.01, "Enter valid fuel cost"),
});

type CalculateFormValues = z.infer<typeof calculateSchema>;

const CROPS = ["Wheat", "Corn", "Soybeans", "Oats", "Canola", "Spring Wheat", "Rice", "Cotton"];

const FIELD_INPUT = "w-full px-3 py-2 rounded-lg bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none text-sm";

export default function Dashboard() {
  const [selectedCity, setSelectedCity] = useState<OntarioCity | null>(null);
  const [selectedResult, setSelectedResult] = useState<CityResult | undefined>(undefined);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [farmLocation, setFarmLocation] = useState<FarmLocation | null>(null);

  // Farmer-friendly quantity inputs
  const [inputMode, setInputMode] = useState<'acres' | 'bushels'>('acres');
  const [acres, setAcres] = useState(100);
  const [yieldPerAcre, setYieldPerAcre] = useState(80);
  const [costPerAcre, setCostPerAcre] = useState(350);
  const [directBushels, setDirectBushels] = useState(8000);
  const [directTotalCost, setDirectTotalCost] = useState(35000);

  const formQuantity = inputMode === 'acres' ? acres * yieldPerAcre : directBushels;
  const totalProductionCostDollars = inputMode === 'acres' ? costPerAcre * acres : directTotalCost;
  const totalProductionCost = formQuantity > 0 ? totalProductionCostDollars / formQuantity : 0;

  const { register, handleSubmit, watch, formState: { errors } } = useForm<CalculateFormValues>({
    resolver: zodResolver(calculateSchema),
    defaultValues: {
      crop: "Wheat",
      fuelCostPerMile: 4.50,
    }
  });

  const selectedCrop = watch("crop");
  const formFuelCost = watch("fuelCostPerMile");

  const { data: commodityData, isLoading: isPriceLoading } = useGetCommodityPrice(
    { crop: selectedCrop.toLowerCase() },
    { query: { enabled: !!selectedCrop } }
  );

  const { data: cities = [] } = useGetOntarioCities(undefined, { query: { enabled: true } });
  const calculateMutation = useCalculateProfitability();
  const aiAdvice = useAiAdviceStream();

  const breakEvenPrice = useMemo(() => totalProductionCost, [totalProductionCost]);
  const profitMarginPerBushel = useMemo(() => {
    if (!commodityData) return null;
    return commodityData.price - breakEvenPrice;
  }, [commodityData, breakEvenPrice]);

  const onSubmit = (data: CalculateFormValues) => {
    if (!commodityData) return;
    calculateMutation.mutate({
      data: {
        crop: data.crop.toLowerCase(),
        quantity: formQuantity,
        fuelCostPerMile: data.fuelCostPerMile,
        laborCostPerBushel: totalProductionCost,
        marketPrice: commodityData.price,
        ...(farmLocation ? { farmLat: farmLocation.lat, farmLng: farmLocation.lng, farmAddress: farmLocation.displayName } : {}),
      }
    }, {
      onSuccess: (resp) => {
        setHasCalculated(true);
        if (selectedCity) {
          const updated = resp.results.find(r => r.city.id === selectedCity.id);
          if (updated) setSelectedResult(updated);
        }
        try {
          localStorage.setItem('agrimatch_last_calc', JSON.stringify({
            crop: data.crop,
            quantity: formQuantity,
            fuelCostPerMile: data.fuelCostPerMile,
            marketPrice: commodityData!.price,
            laborCostPerBushel: totalProductionCost,
            results: resp.results,
            timestamp: Date.now(),
          }));
        } catch { /* ignore storage errors */ }
      }
    });
  };

  const chatContext = useMemo(() => ({
    crop: selectedCrop,
    quantity: formQuantity,
    inputMode,
    ...(inputMode === 'acres' ? { acres, yieldPerAcre, costPerAcre } : { directBushels, directTotalCost }),
    farmLocation: farmLocation?.displayName ?? 'Ontario (location not set)',
    marketPrice: commodityData?.price,
    marketTrend: commodityData ? (commodityData.changePercent >= 0 ? `rising ${commodityData.changePercent.toFixed(2)}%` : `falling ${Math.abs(commodityData.changePercent).toFixed(2)}%`) : 'unknown',
    costs: {
      totalDollars: totalProductionCostDollars,
      totalPerBu: totalProductionCost,
    },
    breakEvenPrice,
    profitMarginPerBushel: profitMarginPerBushel ?? null,
    topCities: calculateMutation.data?.results.slice(0, 3).map(r => ({
      city: r.city.name,
      score: r.profitabilityScore,
      netRevenue: r.netRevenue,
      distanceMiles: r.city.distanceMiles,
      harvestRecommendation: r.harvestRecommendation,
    })) ?? [],
  }), [selectedCrop, formQuantity, inputMode, acres, yieldPerAcre, costPerAcre, directBushels, directTotalCost, farmLocation, commodityData, totalProductionCostDollars, totalProductionCost, breakEvenPrice, profitMarginPerBushel, calculateMutation.data]);

  const handleGetAdvice = () => {
    if (!calculateMutation.data || !commodityData || !selectedCity) return;

    const trend = commodityData.changePercent >= 0 ? 'rising' : 'falling';
    const topCity = calculateMutation.data.results[0];

    aiAdvice.getAdvice({
      crop: selectedCrop,
      quantity: formQuantity,
      marketPrice: commodityData.price,
      results: calculateMutation.data.results,
      systemContext: `
FARM LOCATION: ${farmLocation?.displayName ?? 'Ontario (not specified)'}
INPUT MODE: ${inputMode === 'acres' ? `${acres} acres × ${yieldPerAcre} bu/ac = ${formQuantity.toLocaleString()} bu` : `${formQuantity.toLocaleString()} bu total`}

FARM COST SUMMARY:
- Total production cost: $${totalProductionCostDollars.toLocaleString()} ($${totalProductionCost.toFixed(2)}/bu)
- Break-even price: $${breakEvenPrice.toFixed(2)}/bu
- Current market price: $${commodityData.price.toFixed(4)}/bu (${trend} ${Math.abs(commodityData.changePercent).toFixed(2)}% today)
- Profit margin at current price: $${profitMarginPerBushel?.toFixed(4) ?? 'N/A'}/bu
- Total harvest quantity: ${formQuantity.toLocaleString()} bushels
- Best ranked city right now: ${topCity?.city.name} (score ${topCity?.profitabilityScore}/100, net $${topCity?.netRevenue?.toLocaleString()}, ${topCity?.city.distanceMiles} miles away)
- Selected city: ${selectedCity.name} — Harvest status: ${selectedResult?.harvestRecommendation ?? 'unknown'}

The farmer wants advice on their best selling strategy.`
    });
  };

  const onCityClick = (city: OntarioCity, result?: CityResult) => {
    setSelectedCity(city);
    setSelectedResult(result);
  };

  const resultsMap = calculateMutation.data?.results;

  return (
    <div className="flex h-full w-full overflow-hidden bg-background text-foreground">

      {/* LEFT SIDEBAR */}
      <aside className="w-[315px] shrink-0 border-r border-border/50 bg-card/50 backdrop-blur flex flex-col z-10 shadow-2xl overflow-y-auto">

        {/* Branding */}
        <div className="px-5 py-4 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center shadow-lg shadow-primary/20">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-display font-bold text-foreground leading-tight">AgriMatch <span className="text-primary">AI</span></h1>
              <p className="text-[9px] font-bold text-muted-foreground tracking-widest uppercase">Ontario Command Center</p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-5 flex-1">

          {/* Farm Location */}
          <FarmLocationCard
            onLocationSet={setFarmLocation}
            farmLocation={farmLocation}
          />

          <div className="border-t border-border/40" />

          {/* Calculator */}
          <section>
            <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
              <Tractor className="w-3.5 h-3.5" /> True-Profit Calculator
            </h3>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">

              {/* Crop */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-foreground">Crop Type</label>
                <select {...register("crop")} className={FIELD_INPUT}>
                  {CROPS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {/* Mode toggle */}
              <div className="flex rounded-lg border border-border overflow-hidden text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setInputMode('acres')}
                  className={cn(
                    "flex-1 py-1.5 flex items-center justify-center gap-1.5 transition-colors",
                    inputMode === 'acres' ? "bg-primary text-white" : "bg-secondary/40 text-muted-foreground hover:bg-secondary"
                  )}
                >
                  {inputMode === 'acres' ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                  By Acres
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('bushels')}
                  className={cn(
                    "flex-1 py-1.5 flex items-center justify-center gap-1.5 transition-colors",
                    inputMode === 'bushels' ? "bg-primary text-white" : "bg-secondary/40 text-muted-foreground hover:bg-secondary"
                  )}
                >
                  {inputMode === 'bushels' ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                  By Bushels
                </button>
              </div>

              {/* Inputs change by mode */}
              <AnimatePresence mode="wait">
                {inputMode === 'acres' ? (
                  <motion.div key="acres" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-border bg-secondary/20 p-3 space-y-2.5">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <Wheat className="w-3.5 h-3.5 text-amber-500" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Harvest Details</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-foreground">Acres grown</label>
                        <input
                          type="number" step="1" value={acres}
                          onChange={e => setAcres(Number(e.target.value))}
                          className={cn(FIELD_INPUT, "text-xs py-1.5")}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-foreground">Yield <span className="text-muted-foreground font-normal">bu/ac</span></label>
                        <input
                          type="number" step="1" value={yieldPerAcre}
                          onChange={e => setYieldPerAcre(Number(e.target.value))}
                          className={cn(FIELD_INPUT, "text-xs py-1.5")}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] bg-primary/5 border border-primary/20 rounded-lg px-2.5 py-1.5">
                      <span className="text-muted-foreground">= Total harvest</span>
                      <span className="font-bold text-primary">{(acres * yieldPerAcre).toLocaleString()} bu</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-medium text-foreground">Cost per acre <span className="text-muted-foreground font-normal">$/ac</span></label>
                        <span className="text-[9px] text-muted-foreground">= ${yieldPerAcre > 0 ? (costPerAcre / yieldPerAcre).toFixed(2) : '0.00'}/bu</span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                        <input
                          type="number" step="10" value={costPerAcre}
                          onChange={e => setCostPerAcre(Number(e.target.value))}
                          className={cn(FIELD_INPUT, "text-xs py-1.5 pl-5")}
                          placeholder="350"
                        />
                      </div>
                      <p className="text-[9px] text-muted-foreground">All-in: seed, fert, chemicals, machinery, labor · not land rent</p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="bushels" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-border bg-secondary/20 p-3 space-y-2.5">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <Wheat className="w-3.5 h-3.5 text-amber-500" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Harvest Details</span>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-foreground">Total bushels harvested</label>
                      <input
                        type="number" step="100" value={directBushels}
                        onChange={e => setDirectBushels(Number(e.target.value))}
                        className={cn(FIELD_INPUT, "text-xs py-1.5")}
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-medium text-foreground">Total production cost <span className="text-muted-foreground font-normal">$</span></label>
                        <span className="text-[9px] text-muted-foreground">= ${directBushels > 0 ? (directTotalCost / directBushels).toFixed(2) : '0.00'}/bu</span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                        <input
                          type="number" step="100" value={directTotalCost}
                          onChange={e => setDirectTotalCost(Number(e.target.value))}
                          className={cn(FIELD_INPUT, "text-xs py-1.5 pl-5")}
                          placeholder="35000"
                        />
                      </div>
                      <p className="text-[9px] text-muted-foreground">Seed + fertilizer + chemicals + machinery + labor · not land rent</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Fuel */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-foreground">Fuel cost <span className="text-muted-foreground font-normal">$/mi (truck)</span></label>
                <input type="number" step="0.01" {...register("fuelCostPerMile")} className={FIELD_INPUT} placeholder="4.50" />
                {errors.fuelCostPerMile && <p className="text-[10px] text-destructive">{errors.fuelCostPerMile.message}</p>}
              </div>

              {/* Summary row */}
              <div className="rounded-lg bg-secondary/30 border border-border/60 px-3 py-2 space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-muted-foreground">Total cost</span>
                  <span className="font-bold text-foreground">
                    ${totalProductionCostDollars.toLocaleString()} → ${totalProductionCost.toFixed(2)}/bu
                  </span>
                </div>
                {commodityData && profitMarginPerBushel !== null && (
                  <div className="flex justify-between text-[11px]">
                    <span className="text-muted-foreground">Profit margin</span>
                    <span className={cn("font-bold", profitMarginPerBushel >= 0 ? "text-emerald-500" : "text-red-500")}>
                      {profitMarginPerBushel >= 0 ? '+' : ''}${profitMarginPerBushel.toFixed(2)}/bu
                    </span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={calculateMutation.isPending || isPriceLoading}
                className="w-full py-2.5 rounded-lg font-bold text-white bg-gradient-to-r from-primary to-emerald-500 shadow-lg shadow-primary/25 hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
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
          <section className="bg-background rounded-xl p-3.5 border border-border">
            <div className="flex items-center justify-between mb-2.5">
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
                <div className="h-7 bg-muted rounded w-1/2" />
                <div className="h-3 bg-muted rounded w-1/3" />
              </div>
            ) : commodityData ? (
              <div>
                <div className="flex items-baseline gap-1.5 mb-1">
                  <span className="text-2xl font-display font-bold text-foreground">${commodityData.price.toFixed(2)}</span>
                  <span className="text-xs text-muted-foreground font-medium">/ {commodityData.unit}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded",
                    commodityData.change >= 0 ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                  )}>
                    {commodityData.change >= 0 ? "▲" : "▼"} {Math.abs(commodityData.change).toFixed(2)} ({commodityData.changePercent.toFixed(2)}%)
                  </div>
                  {commodityData.changePercent > 0.5 && (
                    <span className="text-[10px] text-emerald-500 font-medium">Prices rising — good time to sell</span>
                  )}
                  {commodityData.changePercent < -0.5 && (
                    <span className="text-[10px] text-amber-500 font-medium">Prices falling — consider storing</span>
                  )}
                </div>
              </div>
            ) : null}
          </section>
        </div>

        {/* Map Legend */}
        <div className="px-4 py-4 border-t border-border/50 bg-secondary/10 mt-auto">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">Profit Score Legend</h4>
          <div className="space-y-1.5 text-xs">
            <div className="h-2.5 rounded-full w-full" style={{ background: 'linear-gradient(to right, #ef4444, #f97316, #eab308, #84cc16, #22c55e)' }} />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>0 — Poor</span><span>50 — Fair</span><span>100 — Excellent</span>
            </div>
            <div className="flex items-center gap-2 pt-1.5">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-amber-500 border-dashed animate-pulse shrink-0" />
              <span className="flex items-center gap-1 text-[10px]"><ShieldAlert className="w-3 h-3 text-amber-500" /> Travel Alert</span>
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
            laborCostPerBushel={totalProductionCost}
            onClose={() => { setSelectedCity(null); setSelectedResult(undefined); }}
            onGetAdvice={handleGetAdvice}
            isAdviceLoading={aiAdvice.isStreaming}
          />
        )}
      </AnimatePresence>

      {/* Floating AI Chatbot */}
      <ChatDrawer farmContext={chatContext as Record<string, unknown>} />

    </div>
  );
}
