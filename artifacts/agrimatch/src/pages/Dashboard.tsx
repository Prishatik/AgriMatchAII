import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Tractor, Sprout, TrendingUp, AlertCircle, MapPin, 
  DollarSign, ArrowRight, Activity, Leaf, BrainCircuit 
} from 'lucide-react';

import { useGetCommodityPrice, useCalculateProfitability, RetailerResult } from '@workspace/api-client-react';
import { useAiAdviceStream } from '@/hooks/use-ai-advice';
import { cn } from '@/lib/utils';
import { ScoreGauge } from '@/components/ScoreGauge';
import { AiAdvicePanel } from '@/components/AiAdvicePanel';

// Zod Schema for the Calculator Form
const calculateSchema = z.object({
  crop: z.string().min(1, "Please select a crop"),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
  fuelCostPerMile: z.coerce.number().min(0.1, "Enter valid fuel cost"),
});

type CalculateFormValues = z.infer<typeof calculateSchema>;

const CROPS = ["Wheat", "Corn", "Soybeans", "Rice", "Cotton"];

export default function Dashboard() {
  const [hasCalculated, setHasCalculated] = useState(false);
  
  const { register, handleSubmit, watch, formState: { errors } } = useForm<CalculateFormValues>({
    resolver: zodResolver(calculateSchema),
    defaultValues: {
      crop: "Wheat",
      quantity: 5000,
      fuelCostPerMile: 4.50,
    }
  });

  const selectedCrop = watch("crop");
  const formQuantity = watch("quantity");

  // Fetch live price when crop changes
  const { data: commodityData, isLoading: isPriceLoading } = useGetCommodityPrice(
    { crop: selectedCrop.toLowerCase() },
    { query: { enabled: !!selectedCrop } }
  );

  // Profitability Mutation
  const calculateMutation = useCalculateProfitability();
  
  // AI Advice Stream Hook
  const aiAdvice = useAiAdviceStream();

  const onSubmit = (data: CalculateFormValues) => {
    if (!commodityData) return;
    
    calculateMutation.mutate({
      data: {
        crop: data.crop.toLowerCase(),
        quantity: data.quantity,
        fuelCostPerMile: data.fuelCostPerMile,
        marketPrice: commodityData.price,
      }
    }, {
      onSuccess: () => {
        setHasCalculated(true);
      }
    });
  };

  const handleGetAdvice = () => {
    if (!calculateMutation.data || !commodityData) return;
    
    aiAdvice.getAdvice({
      crop: selectedCrop,
      quantity: formQuantity,
      marketPrice: commodityData.price,
      results: calculateMutation.data.results,
      systemContext: "Current market conditions are highly volatile. Provide a concise, highly analytical recommendation highlighting the true net profit differences."
    });
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 glass-card border-b border-border/50 border-x-0 border-t-0 rounded-none rounded-b-3xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center shadow-lg shadow-primary/20">
              <Leaf className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold text-foreground leading-tight">AgriMatch <span className="text-primary">AI</span></h1>
              <p className="text-xs font-medium text-muted-foreground tracking-wide uppercase">Command Center</p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <span className="flex items-center gap-2"><Activity className="w-4 h-4 text-emerald-500" /> System Online</span>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 md:pt-12">
        {/* Header Section */}
        <div className="mb-10 text-center md:text-left">
          <h2 className="text-3xl md:text-5xl font-display font-bold text-foreground mb-4">
            Know Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-emerald-400">True Profit</span> Before You Sell.
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl">
            Don't let hidden transport and silo costs eat your margins. Calculate exact net revenue across local buyers in real-time.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Calculator Form */}
          <div className="lg:col-span-4">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="glass-card rounded-3xl p-6 relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-emerald-400" />
              <h3 className="text-xl font-display font-semibold mb-6 flex items-center gap-2">
                <Tractor className="w-5 h-5 text-primary" />
                Trip Parameters
              </h3>
              
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Crop Type</label>
                  <select 
                    {...register("crop")}
                    className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                  >
                    {CROPS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {errors.crop && <p className="text-xs text-destructive">{errors.crop.message}</p>}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground flex justify-between">
                    Quantity 
                    <span className="text-muted-foreground font-normal">Bushels</span>
                  </label>
                  <input 
                    type="number"
                    {...register("quantity")}
                    className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                    placeholder="e.g., 5000"
                  />
                  {errors.quantity && <p className="text-xs text-destructive">{errors.quantity.message}</p>}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground flex justify-between">
                    Fuel & Labor Cost 
                    <span className="text-muted-foreground font-normal">$/Mile</span>
                  </label>
                  <input 
                    type="number"
                    step="0.01"
                    {...register("fuelCostPerMile")}
                    className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                    placeholder="e.g., 4.50"
                  />
                  {errors.fuelCostPerMile && <p className="text-xs text-destructive">{errors.fuelCostPerMile.message}</p>}
                </div>

                <button 
                  type="submit"
                  disabled={calculateMutation.isPending || isPriceLoading}
                  className="w-full py-4 mt-4 rounded-xl font-semibold text-white bg-gradient-to-r from-primary to-emerald-500 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {calculateMutation.isPending ? "Calculating..." : "Calculate True Profit"}
                  {!calculateMutation.isPending && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            </motion.div>

            {/* Live Market Price Card */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="mt-6 glass-card rounded-3xl p-6"
            >
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Live Market Data
              </h3>
              
              {isPriceLoading ? (
                <div className="animate-pulse flex flex-col gap-3">
                  <div className="h-8 bg-muted rounded w-1/2"></div>
                  <div className="h-4 bg-muted rounded w-1/3"></div>
                </div>
              ) : commodityData ? (
                <div>
                  <div className="flex items-end gap-3 mb-1">
                    <span className="text-4xl font-display font-bold text-foreground">
                      ${commodityData.price.toFixed(2)}
                    </span>
                    <span className="text-lg text-muted-foreground pb-1">/ {commodityData.unit}</span>
                  </div>
                  <div className={cn(
                    "inline-flex items-center gap-1 text-sm font-medium px-2 py-1 rounded-md",
                    commodityData.change >= 0 ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"
                  )}>
                    {commodityData.change >= 0 ? "+" : ""}{commodityData.change.toFixed(2)} ({commodityData.changePercent.toFixed(2)}%)
                  </div>
                  <p className="text-xs text-muted-foreground mt-4">
                    Last updated: {new Date(commodityData.lastUpdated).toLocaleTimeString()}
                  </p>
                </div>
              ) : null}
            </motion.div>
          </div>

          {/* Right Column: Results & AI Advice */}
          <div className="lg:col-span-8">
            <AnimatePresence mode="wait">
              {!hasCalculated ? (
                <motion.div 
                  key="empty-state"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="h-full min-h-[400px] glass-card rounded-3xl flex flex-col items-center justify-center p-8 text-center"
                >
                  <div className="w-24 h-24 rounded-full bg-primary/5 flex items-center justify-center mb-6">
                    <Sprout className="w-12 h-12 text-primary opacity-50" />
                  </div>
                  <h3 className="text-2xl font-display font-semibold text-foreground mb-2">Ready to Analyze</h3>
                  <p className="text-muted-foreground max-w-md">
                    Enter your trip parameters on the left and click calculate to reveal your true net margins across local buyers.
                  </p>
                </motion.div>
              ) : (
                <motion.div 
                  key="results"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  {/* Retailer Audit Table */}
                  <div className="glass-card rounded-3xl overflow-hidden">
                    <div className="p-6 border-b border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h3 className="text-xl font-display font-semibold text-foreground">Retailer Audit</h3>
                        <p className="text-sm text-muted-foreground">True net revenue accounting for distance and fees.</p>
                      </div>
                      <button 
                        onClick={handleGetAdvice}
                        disabled={aiAdvice.isStreaming}
                        className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors flex items-center gap-2 disabled:opacity-50"
                      >
                        <BrainCircuit className="w-4 h-4" />
                        Ask AI Advisor
                      </button>
                    </div>
                    
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-muted/30">
                            <th className="py-4 px-6 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Buyer</th>
                            <th className="py-4 px-6 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Costs (Transport+Silo)</th>
                            <th className="py-4 px-6 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Net Revenue</th>
                            <th className="py-4 px-6 text-xs font-semibold text-muted-foreground uppercase tracking-wider text-center">Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                          {calculateMutation.data?.results.map((result: RetailerResult) => {
                            const isBest = result.retailer.id === calculateMutation.data?.bestRetailerId;
                            
                            return (
                              <tr 
                                key={result.retailer.id}
                                className={cn(
                                  "transition-colors hover:bg-muted/10 relative",
                                  isBest && "bg-emerald-500/5 hover:bg-emerald-500/10"
                                )}
                              >
                                {isBest && (
                                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                                )}
                                
                                <td className="py-5 px-6">
                                  <div className="font-semibold text-foreground flex items-center gap-2">
                                    {result.retailer.name}
                                    {isBest && <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-emerald-500 text-white">Top Choice</span>}
                                  </div>
                                  <div className="text-xs text-muted-foreground mt-1 flex items-center gap-3">
                                    <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {result.retailer.distanceMiles} mi</span>
                                    {result.retailer.regionAlert && (
                                      <span className="flex items-center gap-1 text-amber-500" title={result.retailer.regionAlert}>
                                        <AlertCircle className="w-3 h-3" /> Alert
                                      </span>
                                    )}
                                  </div>
                                </td>
                                
                                <td className="py-5 px-6">
                                  <div className="text-sm font-medium text-red-500/80">
                                    -${(result.transportCost + result.siloFees).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                  </div>
                                  <div className="text-xs text-muted-foreground mt-1">
                                    Base offer: ${result.effectivePrice.toFixed(2)}/bu
                                  </div>
                                </td>
                                
                                <td className="py-5 px-6">
                                  <div className="text-lg font-display font-bold text-foreground">
                                    ${result.netRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                  </div>
                                </td>
                                
                                <td className="py-5 px-6 flex justify-center">
                                  <ScoreGauge score={result.profitabilityScore} label={result.scoreLabel} className="scale-75 origin-center" />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* AI Advice Panel */}
                  {(aiAdvice.text || aiAdvice.isStreaming) && (
                    <AiAdvicePanel 
                      text={aiAdvice.text} 
                      isStreaming={aiAdvice.isStreaming} 
                      recommendedAction={aiAdvice.recommendedAction}
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}
