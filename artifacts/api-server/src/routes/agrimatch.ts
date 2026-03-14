import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  GetCommodityPriceQueryParams,
  CalculateProfitabilityBody,
  GetAiAdviceBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

const CROP_SYMBOLS: Record<string, { symbol: string; unit: string }> = {
  wheat: { symbol: "ZW=F", unit: "bushel" },
  corn: { symbol: "ZC=F", unit: "bushel" },
  soybeans: { symbol: "ZS=F", unit: "bushel" },
  rice: { symbol: "ZR=F", unit: "cwt" },
  cotton: { symbol: "CT=F", unit: "lb" },
};

const MOCK_PRICES: Record<string, { price: number; change: number; changePercent: number }> = {
  wheat: { price: 5.42, change: 0.08, changePercent: 1.5 },
  corn: { price: 4.35, change: -0.03, changePercent: -0.7 },
  soybeans: { price: 11.85, change: 0.22, changePercent: 1.9 },
  rice: { price: 15.20, change: 0.10, changePercent: 0.66 },
  cotton: { price: 0.82, change: -0.01, changePercent: -1.2 },
};

const RETAILERS = [
  {
    id: "retailer-a",
    name: "GrainCo Central",
    premium: 0.12,
    distanceMiles: 18,
    siloFeePerBushel: 0.05,
    waitTimeHours: 1.5,
    regionAlert: null,
  },
  {
    id: "retailer-b",
    name: "FarmersFirst Co-op",
    premium: 0.28,
    distanceMiles: 42,
    siloFeePerBushel: 0.04,
    waitTimeHours: 3.5,
    regionAlert: "Storm advisory in effect — may delay transport by 2+ hours",
  },
  {
    id: "retailer-c",
    name: "AgriMarket Express",
    premium: 0.05,
    distanceMiles: 8,
    siloFeePerBushel: 0.08,
    waitTimeHours: 0.5,
    regionAlert: null,
  },
];

router.get("/agrimatch/commodity-price", (req, res) => {
  const parseResult = GetCommodityPriceQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query parameters" });
    return;
  }

  const { crop } = parseResult.data;
  const cropKey = crop.toLowerCase();
  const cropInfo = CROP_SYMBOLS[cropKey];
  const priceData = MOCK_PRICES[cropKey];

  if (!cropInfo || !priceData) {
    res.status(400).json({ error: `Unknown crop: ${crop}` });
    return;
  }

  res.json({
    crop: crop,
    symbol: cropInfo.symbol,
    price: priceData.price,
    currency: "USD",
    unit: cropInfo.unit,
    change: priceData.change,
    changePercent: priceData.changePercent,
    lastUpdated: new Date().toISOString(),
  });
});

router.post("/agrimatch/calculate", (req, res) => {
  const parseResult = CalculateProfitabilityBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { crop, quantity, marketPrice, fuelCostPerMile } = parseResult.data;

  const results = RETAILERS.map((retailer) => {
    const effectivePrice = marketPrice + retailer.premium;
    const transportCost = retailer.distanceMiles * fuelCostPerMile * 2;
    const totalTransportPerBushel = transportCost / quantity;
    const siloFees = retailer.siloFeePerBushel * quantity;
    const netRevenue = (effectivePrice - totalTransportPerBushel - retailer.siloFeePerBushel) * quantity;

    const maxPossibleRevenue = (marketPrice + 0.35) * quantity;
    const minPossibleRevenue = (marketPrice - 0.15) * quantity;
    const range = maxPossibleRevenue - minPossibleRevenue;
    const rawScore = range > 0 ? ((netRevenue - minPossibleRevenue) / range) * 100 : 50;

    let penaltyScore = rawScore;
    if (retailer.regionAlert) penaltyScore -= 10;
    if (retailer.waitTimeHours > 2) penaltyScore -= 5;

    const profitabilityScore = Math.max(0, Math.min(100, Math.round(penaltyScore)));

    let scoreLabel: string;
    let recommendedAction: string;
    if (profitabilityScore >= 81) {
      scoreLabel = "Excellent";
      recommendedAction = "Sell immediately — top-tier profit opportunity";
    } else if (profitabilityScore >= 61) {
      scoreLabel = "Good";
      recommendedAction = "Strong option — consider selling now";
    } else if (profitabilityScore >= 41) {
      scoreLabel = "Fair";
      recommendedAction = "Acceptable but explore alternatives";
    } else {
      scoreLabel = "Poor";
      recommendedAction = "Avoid — costs outweigh benefits";
    }

    return {
      retailer,
      marketPrice,
      effectivePrice: Math.round(effectivePrice * 100) / 100,
      transportCost: Math.round(transportCost * 100) / 100,
      siloFees: Math.round(siloFees * 100) / 100,
      netRevenue: Math.round(netRevenue * 100) / 100,
      profitabilityScore,
      scoreLabel,
      recommendedAction,
    };
  });

  const bestResult = results.reduce((best, r) =>
    r.profitabilityScore > best.profitabilityScore ? r : best
  );

  res.json({
    crop,
    quantity,
    marketPrice,
    results,
    bestRetailerId: bestResult.retailer.id,
  });
});

router.post("/agrimatch/ai-advice", async (req, res) => {
  const parseResult = GetAiAdviceBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { crop, quantity, marketPrice, results, systemContext } = parseResult.data;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const bestResult = results.reduce((best: typeof results[0], r: typeof results[0]) =>
    r.profitabilityScore > best.profitabilityScore ? r : best
  );

  const retailerSummary = results.map((r: typeof results[0]) =>
    `- ${r.retailer.name}: Score ${r.profitabilityScore}/100 (${r.scoreLabel}), Net Revenue: $${r.netRevenue.toFixed(2)}, Premium: $${r.retailer.premium}/bu, Distance: ${r.retailer.distanceMiles}mi, Wait: ${r.retailer.waitTimeHours}h${r.retailer.regionAlert ? `, ALERT: ${r.retailer.regionAlert}` : ""}`
  ).join("\n");

  const systemPrompt = `You are AgriMatch AI, an expert agricultural financial advisor. You help small-scale farmers make optimal selling decisions based on real-time profitability data.

Your role is to analyze retailer options and provide clear, actionable advice that explains the "why" behind the recommendation — not just the numbers. You are direct, empathetic, and data-driven. You speak like a trusted advisor, not a spreadsheet.

Always include:
1. A clear recommendation (which retailer and why)
2. The key hidden costs or risks farmers might miss
3. A specific dollar amount or percentage advantage
4. A confidence level for the recommendation (expressed as a score out of 100)

Keep your response concise (150-200 words max). Lead with the action, then justify it.`;

  const userMessage = `A farmer wants to sell ${quantity} bushels of ${crop} at the current market price of $${marketPrice}/bushel.

Here are today's retailer options:
${retailerSummary}

${systemContext ? `Additional context: ${systemContext}` : ""}

Best option by score: ${bestResult.retailer.name} (Score: ${bestResult.profitabilityScore}/100)

Please provide your expert recommendation with cognitive reasoning. Conclude with a confidence score like "Recommendation Confidence: 82/100".`;

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error("AI advice error:", err);
    res.write(`data: ${JSON.stringify({ error: "AI advisor temporarily unavailable. Please try again." })}\n\n`);
    res.end();
  }
});

export default router;
