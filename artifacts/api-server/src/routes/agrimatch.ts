import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  GetCommodityPriceQueryParams,
  GetOntarioCitiesQueryParams,
  CalculateProfitabilityBody,
  GetAiAdviceBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

const CROP_CONFIG: Record<string, { symbol: string; unit: string; fallbackPrice: number; fallbackChange: number; priceDivisor: number }> = {
  wheat: { symbol: "ZW=F", unit: "bushel", fallbackPrice: 5.42, fallbackChange: 0.08, priceDivisor: 100 },
  corn: { symbol: "ZC=F", unit: "bushel", fallbackPrice: 4.35, fallbackChange: -0.03, priceDivisor: 100 },
  soybeans: { symbol: "ZS=F", unit: "bushel", fallbackPrice: 11.85, fallbackChange: 0.22, priceDivisor: 100 },
  rice: { symbol: "ZR=F", unit: "cwt", fallbackPrice: 15.20, fallbackChange: 0.10, priceDivisor: 100 },
  cotton: { symbol: "CT=F", unit: "lb", fallbackPrice: 0.82, fallbackChange: -0.01, priceDivisor: 100 },
};

const ONTARIO_CITIES = [
  { id: "toronto", name: "Toronto", lat: 43.6532, lng: -79.3832, region: "Southern", population: 2731571, demandScore: 95, premium: 0.32, distanceMiles: 65, siloFeePerBushel: 0.04, waitTimeHours: 2.5, marketCapacity: 120000 },
  { id: "ottawa", name: "Ottawa", lat: 45.4215, lng: -75.6972, region: "Eastern", population: 994837, demandScore: 80, premium: 0.22, distanceMiles: 280, siloFeePerBushel: 0.05, waitTimeHours: 2.0, marketCapacity: 60000 },
  { id: "hamilton", name: "Hamilton", lat: 43.2557, lng: -79.8711, region: "Southern", population: 536917, demandScore: 85, premium: 0.28, distanceMiles: 35, siloFeePerBushel: 0.04, waitTimeHours: 1.5, marketCapacity: 80000 },
  { id: "london", name: "London", lat: 42.9849, lng: -81.2453, region: "Southern", population: 422324, demandScore: 70, premium: 0.18, distanceMiles: 80, siloFeePerBushel: 0.05, waitTimeHours: 1.0, marketCapacity: 55000 },
  { id: "kitchener", name: "Kitchener", lat: 43.4516, lng: -80.4925, region: "Southern", population: 256885, demandScore: 75, premium: 0.20, distanceMiles: 20, siloFeePerBushel: 0.04, waitTimeHours: 0.75, marketCapacity: 45000 },
  { id: "windsor", name: "Windsor", lat: 42.3149, lng: -83.0364, region: "Southern", population: 217188, demandScore: 60, premium: 0.12, distanceMiles: 175, siloFeePerBushel: 0.06, waitTimeHours: 1.0, marketCapacity: 35000 },
  { id: "barrie", name: "Barrie", lat: 44.3894, lng: -79.6903, region: "Central", population: 153356, demandScore: 55, premium: 0.14, distanceMiles: 90, siloFeePerBushel: 0.05, waitTimeHours: 1.25, marketCapacity: 28000 },
  { id: "guelph", name: "Guelph", lat: 43.5448, lng: -80.2482, region: "Southern", population: 132397, demandScore: 78, premium: 0.22, distanceMiles: 12, siloFeePerBushel: 0.04, waitTimeHours: 0.5, marketCapacity: 40000 },
  { id: "kingston", name: "Kingston", lat: 44.2312, lng: -76.4860, region: "Eastern", population: 132485, demandScore: 65, premium: 0.16, distanceMiles: 220, siloFeePerBushel: 0.05, waitTimeHours: 1.5, marketCapacity: 30000 },
  { id: "sudbury", name: "Sudbury", lat: 46.4917, lng: -80.9930, region: "Northern", population: 92059, demandScore: 40, premium: 0.08, distanceMiles: 280, siloFeePerBushel: 0.07, waitTimeHours: 2.0, marketCapacity: 18000 },
  { id: "thunderbay", name: "Thunder Bay", lat: 48.3809, lng: -89.2477, region: "Northern", population: 107909, demandScore: 35, premium: 0.06, distanceMiles: 750, siloFeePerBushel: 0.08, waitTimeHours: 3.0, marketCapacity: 22000 },
  { id: "peterborough", name: "Peterborough", lat: 44.3091, lng: -78.3197, region: "Central", population: 83651, demandScore: 62, premium: 0.16, distanceMiles: 120, siloFeePerBushel: 0.05, waitTimeHours: 1.0, marketCapacity: 25000 },
];

let _yahooFinance: any = null;
async function getYFInstance() {
  if (!_yahooFinance) {
    const mod = await import("yahoo-finance2");
    const YahooFinance = mod.default as any;
    _yahooFinance = new YahooFinance();
  }
  return _yahooFinance;
}

async function fetchYahooFinancePrice(symbol: string) {
  try {
    const yf = await getYFInstance();
    const quote = await yf.quote(symbol);
    return {
      price: (quote.regularMarketPrice as number) ?? null,
      change: (quote.regularMarketChange as number) ?? 0,
      changePercent: (quote.regularMarketChangePercent as number) ?? 0,
    };
  } catch (err) {
    console.warn(`Yahoo Finance error for ${symbol}:`, err);
    return null;
  }
}

async function fetchOpenMeteoWeather(lat: number, lng: number) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,wind_speed_10m,precipitation,weather_code&timezone=America%2FToronto&forecast_days=1`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json() as {
      current: {
        temperature_2m: number;
        wind_speed_10m: number;
        precipitation: number;
        weather_code: number;
      };
    };
    const c = data.current;
    const code = c.weather_code;
    let condition = "Clear";
    let travelAlert = false;
    if (code >= 95) { condition = "Thunderstorm"; travelAlert = true; }
    else if (code >= 71) { condition = "Snow"; travelAlert = true; }
    else if (code >= 61) { condition = "Rain"; travelAlert = false; }
    else if (code >= 51) { condition = "Drizzle"; travelAlert = false; }
    else if (code >= 45) { condition = "Fog"; travelAlert = c.wind_speed_10m > 40; }
    else if (code >= 1) { condition = "Partly Cloudy"; travelAlert = false; }
    if (c.wind_speed_10m > 60) travelAlert = true;
    return {
      temperature: Math.round(c.temperature_2m * 10) / 10,
      windSpeed: Math.round(c.wind_speed_10m),
      precipitation: c.precipitation,
      weatherCode: code,
      condition,
      travelAlert,
    };
  } catch {
    return { temperature: 8, windSpeed: 15, precipitation: 0, weatherCode: 1, condition: "Partly Cloudy", travelAlert: false };
  }
}

function getHarvestRecommendation(weather: { temperature: number; windSpeed: number; precipitation: number; condition: string; travelAlert: boolean }): string {
  const issues: string[] = [];
  if (weather.travelAlert) issues.push("severe road hazard");
  if (weather.temperature < -10) issues.push("extreme cold (-10°C or below)");
  else if (weather.temperature < 0) issues.push("freezing conditions");
  else if (weather.temperature > 35) issues.push("heat stress risk");
  if (weather.windSpeed > 50) issues.push("dangerously high winds");
  else if (weather.windSpeed > 35) issues.push("elevated wind conditions");
  if (weather.precipitation > 10) issues.push("heavy precipitation");
  else if (weather.precipitation > 2) issues.push("light rain");
  if (weather.condition === "Thunderstorm") issues.push("active thunderstorm");
  if (weather.condition === "Snow") issues.push("snowfall");

  if (issues.length === 0) {
    if (weather.temperature >= 5 && weather.temperature <= 28 && weather.windSpeed < 20) {
      return "Ideal — harvest and deliver today";
    }
    return "Conditions acceptable — proceed with normal caution";
  }
  if (issues.length === 1 && !weather.travelAlert && weather.precipitation <= 2) {
    return `Minor concern (${issues[0]}) — monitor closely`;
  }
  return `Delay recommended — ${issues.join(", ")}`;
}

function calcProfitability(
  city: typeof ONTARIO_CITIES[0],
  marketPrice: number,
  quantity: number,
  fuelCostPerMile: number,
  laborCostPerBushel: number,
  travelAlert: boolean,
) {
  const effectivePrice = marketPrice + city.premium;
  const transportCost = city.distanceMiles * fuelCostPerMile * 2;
  const transportPerBushel = transportCost / quantity;
  const siloFees = city.siloFeePerBushel * quantity;
  const laborCost = laborCostPerBushel * quantity;
  const netRevenue = (effectivePrice - transportPerBushel - city.siloFeePerBushel - laborCostPerBushel) * quantity;

  const maxRev = (marketPrice + 0.38) * quantity;
  const minRev = (marketPrice - 0.15) * quantity;
  const range = maxRev - minRev;
  let rawScore = range > 0 ? ((netRevenue - minRev) / range) * 100 : 50;
  if (travelAlert) rawScore -= 15;
  if (city.waitTimeHours > 2) rawScore -= 6;
  if (laborCostPerBushel > 0.5) rawScore -= 5;
  const profitabilityScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  let scoreLabel: string;
  let recommendedAction: string;
  if (profitabilityScore >= 81) { scoreLabel = "Excellent"; recommendedAction = "Sell immediately"; }
  else if (profitabilityScore >= 61) { scoreLabel = "Good"; recommendedAction = "Strong option"; }
  else if (profitabilityScore >= 41) { scoreLabel = "Fair"; recommendedAction = "Consider alternatives"; }
  else { scoreLabel = "Poor"; recommendedAction = "Avoid selling here"; }

  return { effectivePrice, transportCost, siloFees, laborCost, netRevenue, profitabilityScore, scoreLabel, recommendedAction };
}

router.get("/agrimatch/commodity-price", async (req, res) => {
  const parseResult = GetCommodityPriceQueryParams.safeParse(req.query);
  if (!parseResult.success) { res.status(400).json({ error: "Invalid query" }); return; }

  const { crop } = parseResult.data;
  const cropKey = crop.toLowerCase();
  const config = CROP_CONFIG[cropKey];
  if (!config) { res.status(400).json({ error: `Unknown crop: ${crop}` }); return; }

  const liveData = await fetchYahooFinancePrice(config.symbol);
  const rawPrice = liveData?.price ?? (config.fallbackPrice * config.priceDivisor);
  const rawChange = liveData?.change ?? config.fallbackChange;
  const rawChangePercent = liveData?.changePercent ?? (config.fallbackChange / config.fallbackPrice) * 100;
  const price = rawPrice / config.priceDivisor;
  const change = rawChange / config.priceDivisor;

  res.json({
    crop,
    symbol: config.symbol,
    price: Math.round(price * 10000) / 10000,
    currency: "USD",
    unit: config.unit,
    change: Math.round(change * 10000) / 10000,
    changePercent: Math.round(rawChangePercent * 100) / 100,
    lastUpdated: new Date().toISOString(),
  });
});

router.get("/agrimatch/ontario-cities", async (req, res) => {
  const parsed = GetOntarioCitiesQueryParams.safeParse({
    crop: req.query.crop,
    quantity: req.query.quantity ? parseFloat(req.query.quantity as string) : undefined,
    marketPrice: req.query.marketPrice ? parseFloat(req.query.marketPrice as string) : undefined,
    fuelCostPerMile: req.query.fuelCostPerMile ? parseFloat(req.query.fuelCostPerMile as string) : undefined,
  });

  const hasCalc = parsed.success && parsed.data.quantity && parsed.data.marketPrice && parsed.data.fuelCostPerMile;

  const weatherPromises = ONTARIO_CITIES.map((c) => fetchOpenMeteoWeather(c.lat, c.lng));
  const weathers = await Promise.all(weatherPromises);

  const results = ONTARIO_CITIES.map((city, i) => {
    const weather = weathers[i];
    const demandLevel = city.demandScore >= 75 ? "high" : city.demandScore >= 55 ? "medium" : "low";
    let profitabilityScore: number | null = null;
    let netRevenue: number | null = null;
    if (hasCalc) {
      const calc = calcProfitability(city, parsed.data.marketPrice!, parsed.data.quantity!, parsed.data.fuelCostPerMile!, 0, weather.travelAlert);
      profitabilityScore = calc.profitabilityScore;
      netRevenue = Math.round(calc.netRevenue * 100) / 100;
    }
    return { ...city, demandLevel, weather, profitabilityScore, netRevenue };
  });

  res.json(results);
});

router.post("/agrimatch/calculate", async (req, res) => {
  const parseResult = CalculateProfitabilityBody.safeParse(req.body);
  if (!parseResult.success) { res.status(400).json({ error: "Invalid request" }); return; }

  const { crop, quantity, marketPrice, fuelCostPerMile, laborCostPerBushel = 0 } = parseResult.data;

  const weatherPromises = ONTARIO_CITIES.map((c) => fetchOpenMeteoWeather(c.lat, c.lng));
  const weathers = await Promise.all(weatherPromises);

  const results = ONTARIO_CITIES.map((city, i) => {
    const weather = weathers[i];
    const demandLevel = city.demandScore >= 75 ? "high" : city.demandScore >= 55 ? "medium" : "low";
    const calc = calcProfitability(city, marketPrice, quantity, fuelCostPerMile, laborCostPerBushel, weather.travelAlert);
    const harvestRecommendation = getHarvestRecommendation(weather);
    return {
      city: {
        ...city,
        demandLevel,
        weather,
        profitabilityScore: calc.profitabilityScore,
        netRevenue: Math.round(calc.netRevenue * 100) / 100,
      },
      ...calc,
      netRevenue: Math.round(calc.netRevenue * 100) / 100,
      transportCost: Math.round(calc.transportCost * 100) / 100,
      siloFees: Math.round(calc.siloFees * 100) / 100,
      laborCost: Math.round(calc.laborCost * 100) / 100,
      effectivePrice: Math.round(calc.effectivePrice * 100) / 100,
      harvestRecommendation,
      marketCapacity: city.marketCapacity,
    };
  });

  results.sort((a, b) => b.profitabilityScore - a.profitabilityScore);

  res.json({
    crop,
    quantity,
    marketPrice,
    results,
    bestCityId: results[0].city.id,
  });
});

router.post("/agrimatch/ai-advice", async (req, res) => {
  const parseResult = GetAiAdviceBody.safeParse(req.body);
  if (!parseResult.success) { res.status(400).json({ error: "Invalid request" }); return; }

  const { crop, quantity, marketPrice, results, systemContext } = parseResult.data;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const sorted = [...results].sort((a, b) => b.profitabilityScore - a.profitabilityScore);
  const top3 = sorted.slice(0, 3);
  const worstCity = sorted[sorted.length - 1];

  const summarize = (r: typeof results[0]) =>
    `- ${r.city.name} (${r.city.region} ON): Score ${r.profitabilityScore}/100 (${r.scoreLabel}), Net $${r.netRevenue.toLocaleString()}, Premium +$${r.city.premium}/bu, Distance ${r.city.distanceMiles}mi, Weather: ${r.city.weather?.condition ?? "unknown"} ${r.city.weather?.travelAlert ? "⚠️ TRAVEL ALERT" : "✓ safe"}, Harvest: ${r.harvestRecommendation ?? "N/A"}`;

  const systemPrompt = `You are AgriMatch AI — an expert agricultural commodity advisor for Ontario farmers. You reason like a trading desk analyst combined with a local farm consultant. You know Ontario markets, seasonal storage strategies, and grain trading.

Your response MUST follow this exact structure (use these exact headings):

**DECISION:** [One bold sentence: sell X% now, store Y%, to which cities]

**WHY:**
[2-3 sentences explaining the profit, weather, and market price trend reasoning. Mention break-even price and current margin.]

**SELL NOW:**
[Specific bushels to sell and to which city/cities, with expected net revenue. E.g., "Sell 3,500 bu to Hamilton → est. $X,XXX net"]

**STORE FOR LATER:**
[How many bushels to store, why, and what price trigger to watch for before selling. E.g., "Store 1,500 bu — hold until price rises above $X.XX/bu for better margin"]

**WEATHER NOTE:**
[One sentence on travel/harvest conditions for top city today]

**Confidence: XX/100**

Be specific with numbers. Use the actual farm cost breakdown and market data provided. Address the farmer directly. Total response: 180-220 words.`;

  const userMessage = `Farmer wants to sell ${quantity} bushels of ${crop} at $${marketPrice}/bushel.

Top 3 Ontario buyers by profitability:
${top3.map(summarize).join("\n")}

${systemContext ? `Focus: ${systemContext}` : ""}

Provide expert recommendation factoring in weather and profit.`;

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
      if (content) res.write(`data: ${JSON.stringify({ content })}\n\n`);
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error("AI advice error:", err);
    res.write(`data: ${JSON.stringify({ error: "AI advisor unavailable. Please try again." })}\n\n`);
    res.end();
  }
});

export default router;
