import React, { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import { Tractor, TrendingUp, ShieldAlert, Leaf, Sprout, FlaskConical, Users, Package } from 'lucide-react';

import { useGetCommodityPrice, useGetOntarioCities, useCalculateProfitability, OntarioCity, CityResult } from '@workspace/api-client-react';
import { useAiAdviceStream } from '@/hooks/use-ai-advice';
import { cn } from '@/lib/utils';
import { OntarioMap } from '@/components/OntarioMap';
import { CityDetailPanel } from '@/components/CityDetailPanel';
import { AiAdvicePanel } from '@/components/AiAdvicePanel';
import { FarmLocationCard } from '@/components/FarmLocationCard';
import { ChatDrawer } from '@/components/ChatDrawer';
import { SellStoreDrawer } from '@/components/SellStoreDrawer';

interface FarmLocation {
  lat: number;
  lng: number;
  displayName: string;
}

const calculateSchema = z.object({
  crop: z.string().min(1, "Please select a crop"),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
  fuelCostPerMile: z.coerce.number().min(0.01, "Enter valid fuel cost"),
  seedCostTotal: z.coerce.number().min(0),
  fertilizerCostTotal: z.coerce.number().min(0),
  workersCostTotal: z.coerce.number().min(0),
});

type CalculateFormValues = z.infer<typeof calculateSchema>;

const CROPS = ["Wheat", "Corn", "Soybeans", "Oats", "Canola", "Spring Wheat", "Rice", "Cotton"];

const FIELD_INPUT = "w-full px-3 py-2 rounded-lg bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none text-sm";

export default function Dashboard() {
  const [selectedCity, setSelectedCity] = useState<OntarioCity | null>(null);
  const [selectedResult, setSelectedResult] = useState<CityResult | undefined>(undefined);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [farmLocation, setFarmLocation] = useState<FarmLocation | null>(null);
  const [sellStoreOpen, setSellStoreOpen] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<CalculateFormValues>({
    resolver: zodResolver(calculateSchema),
    defaultValues: {
      crop: "Wheat",
      quantity: 5000,
      fuelCostPerMile: 4.50,
      seedCostTotal: 2250,
      fertilizerCostTotal: 1900,
      workersCostTotal: 600,
    }
  });

  const selectedCrop = watch("crop");
  const formQuantity = watch("quantity");
  const formFuelCost = watch("fuelCostPerMile");
  const formSeedTotal = watch("seedCostTotal");
  const formFertilizerTotal = watch("fertilizerCostTotal");
  const formWorkersTotal = watch("workersCostTotal");

  const qty = Number(formQuantity) || 1;
  const seedPerBu = useMemo(() => (Number(formSeedTotal) || 0) / qty, [formSeedTotal, qty]);
  const fertPerBu = useMemo(() => (Number(formFertilizerTotal) || 0) / qty, [formFertilizerTotal, qty]);
  const workersPerBu = useMemo(() => (Number(formWorkersTotal) || 0) / qty, [formWorkersTotal, qty]);

  const totalProductionCost = useMemo(
    () => seedPerBu + fertPerBu + workersPerBu,
    [seedPerBu, fertPerBu, workersPerBu]
  );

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
    const q = Number(data.quantity) || 1;
    const totalCost = ((data.seedCostTotal || 0) + (data.fertilizerCostTotal || 0) + (data.workersCostTotal || 0)) / q;
    calculateMutation.mutate({
      data: {
        crop: data.crop.toLowerCase(),
        quantity: data.quantity,
        fuelCostPerMile: data.fuelCostPerMile,
        laborCostPerBushel: totalCost,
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
            quantity: data.quantity,
            fuelCostPerMile: data.fuelCostPerMile,
            marketPrice: commodityData!.price,
            laborCostPerBushel: totalCost,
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
    farmLocation: farmLocation?.displayName ?? 'Ontario (location not set)',
    marketPrice: commodityData?.price,
    marketTrend: commodityData ? (commodityData.changePercent >= 0 ? `rising ${commodityData.changePercent.toFixed(2)}%` : `falling ${Math.abs(commodityData.changePercent).toFixed(2)}%`) : 'unknown',
    costs: {
      seedTotal: Number(formSeedTotal) || 0,
      fertilizerTotal: Number(formFertilizerTotal) || 0,
      workersTotal: Number(formWorkersTotal) || 0,
      seedPerBu: seedPerBu,
      fertilizerPerBu: fertPerBu,
      workersPerBu: workersPerBu,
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
  }), [selectedCrop, formQuantity, farmLocation, commodityData, formSeedTotal, formFertilizerTotal, formWorkersTotal, totalProductionCost, breakEvenPrice, profitMarginPerBushel, calculateMutation.data]);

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

FARM COST BREAKDOWN:
- Seed cost: $${(Number(formSeedTotal) || 0).toLocaleString()} total ($${seedPerBu.toFixed(2)}/bu)
- Fertilizer cost: $${(Number(formFertilizerTotal) || 0).toLocaleString()} total ($${fertPerBu.toFixed(2)}/bu)
- Workers/Labor: $${(Number(formWorkersTotal) || 0).toLocaleString()} total ($${workersPerBu.toFixed(2)}/bu)
- Total production cost: $${totalProductionCost.toFixed(2)}/bu
- Break-even price: $${breakEvenPrice.toFixed(2)}/bu
- Current market price: $${commodityData.price.toFixed(4)}/bu (${trend} ${Math.abs(commodityData.changePercent).toFixed(2)}% today)
- Profit margin at current price: $${profitMarginPerBushel?.toFixed(4) ?? 'N/A'}/bu
- Total harvest quantity: ${formQuantity.toLocaleString()} bushels
- Best ranked city right now: ${topCity?.city.name} (score ${topCity?.profitabilityScore}/100, net $${topCity?.netRevenue?.toLocaleString()}, ${topCity?.city.distanceMiles} miles away)
- Selected city: ${selectedCity.name} — Harvest status: ${selectedResult?.harvestRecommendation ?? 'unknown'}

The farmer wants to know: how much should they sell NOW vs STORE for later? Give a specific split recommendation in bushels, and name which city/cities to sell to.`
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

              {/* Crop + Quantity in grid */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1 col-span-2">
                  <label className="text-[11px] font-medium text-foreground">Crop Type</label>
                  <select {...register("crop")} className={FIELD_INPUT}>
                    {CROPS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-foreground">Quantity <span className="text-muted-foreground font-normal">bu</span></label>
                  <input type="number" {...register("quantity")} className={FIELD_INPUT} placeholder="5000" />
                  {errors.quantity && <p className="text-[10px] text-destructive">{errors.quantity.message}</p>}
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-foreground">Fuel <span className="text-muted-foreground font-normal">$/mi</span></label>
                  <input type="number" step="0.01" {...register("fuelCostPerMile")} className={FIELD_INPUT} placeholder="4.50" />
                </div>
              </div>

              {/* Production Costs Section — total dollars, auto-divided by quantity */}
              <div className="rounded-xl border border-border bg-secondary/20 p-3 space-y-2.5">
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Farm Production Costs</h4>
                  <p className="text-[9px] text-muted-foreground mt-0.5">Enter your total spend for this harvest</p>
                </div>

                <div className="space-y-2">
                  {/* Seed */}
                  <div className="flex items-center gap-2">
                    <Sprout className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-0.5">
                        <label className="text-[11px] font-medium text-foreground">Seed</label>
                        <span className="text-[9px] text-muted-foreground">${seedPerBu.toFixed(3)}/bu</span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                        <input
                          type="number" step="10"
                          {...register("seedCostTotal")}
                          className={cn(FIELD_INPUT, "text-xs py-1.5 pl-5")}
                          placeholder="2250"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Fertilizer */}
                  <div className="flex items-center gap-2">
                    <FlaskConical className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-0.5">
                        <label className="text-[11px] font-medium text-foreground">Fertilizer</label>
                        <span className="text-[9px] text-muted-foreground">${fertPerBu.toFixed(3)}/bu</span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                        <input
                          type="number" step="10"
                          {...register("fertilizerCostTotal")}
                          className={cn(FIELD_INPUT, "text-xs py-1.5 pl-5")}
                          placeholder="1900"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Workers */}
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-0.5">
                        <label className="text-[11px] font-medium text-foreground">Workers</label>
                        <span className="text-[9px] text-muted-foreground">${workersPerBu.toFixed(3)}/bu</span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                        <input
                          type="number" step="10"
                          {...register("workersCostTotal")}
                          className={cn(FIELD_INPUT, "text-xs py-1.5 pl-5")}
                          placeholder="600"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Total + Profit margin */}
                <div className="pt-2 border-t border-border/60 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-muted-foreground">Total cost</span>
                    <span className="font-bold text-foreground">
                      ${((Number(formSeedTotal)||0)+(Number(formFertilizerTotal)||0)+(Number(formWorkersTotal)||0)).toLocaleString()} → ${totalProductionCost.toFixed(2)}/bu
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

              <button
                type="button"
                onClick={() => setSellStoreOpen(true)}
                className="w-full py-2.5 rounded-lg font-bold text-foreground bg-secondary border border-border hover:bg-secondary/70 hover:border-primary/40 transition-all flex items-center justify-center gap-2 text-sm"
              >
                <Package className="w-4 h-4 text-primary" />
                Sell vs Store Advisor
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

      {/* Sell vs Store Drawer */}
      <SellStoreDrawer
        open={sellStoreOpen}
        onClose={() => setSellStoreOpen(false)}
        quantity={qty}
        crop={selectedCrop}
        commodityData={commodityData ?? null}
        totalProductionCostPerBu={totalProductionCost}
        farmAddress={farmLocation?.displayName}
        topCityName={calculateMutation.data?.results[0]?.city.name}
        topCityNetRevenue={calculateMutation.data?.results[0]?.netRevenue}
      />
    </div>
  );
}
