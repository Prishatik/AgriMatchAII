import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  GetCommodityPriceQueryParams,
  GetOntarioCitiesQueryParams,
  CalculateProfitabilityBody,
  GetAiAdviceBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

const CROP_CONFIG: Record<string, { symbol: string; unit: string; fallbackPrice: number; fallbackChange: number; priceDivisor: number; emoji: string; description: string }> = {
  wheat:        { symbol: "ZW=F",  unit: "bushel", fallbackPrice: 5.42,  fallbackChange: 0.08,   priceDivisor: 100, emoji: "🌾", description: "Hard Red Winter Wheat (CBOT)" },
  corn:         { symbol: "ZC=F",  unit: "bushel", fallbackPrice: 4.35,  fallbackChange: -0.03,  priceDivisor: 100, emoji: "🌽", description: "Corn Futures (CBOT)" },
  soybeans:     { symbol: "ZS=F",  unit: "bushel", fallbackPrice: 11.85, fallbackChange: 0.22,   priceDivisor: 100, emoji: "🫘", description: "Soybean Futures (CBOT)" },
  oats:         { symbol: "ZO=F",  unit: "bushel", fallbackPrice: 3.40,  fallbackChange: 0.02,   priceDivisor: 100, emoji: "🌿", description: "Oat Futures (CBOT)" },
  canola:       { symbol: "RS=F",  unit: "bushel", fallbackPrice: 16.50, fallbackChange: 0.08,   priceDivisor: 100, emoji: "🌼", description: "Canola Futures (ICE Canada) · est." },
  spring_wheat: { symbol: "KE=F",  unit: "bushel", fallbackPrice: 6.80,  fallbackChange: 0.05,   priceDivisor: 100, emoji: "🌱", description: "Hard Red Spring Wheat (KCBT)" },
  rice:         { symbol: "ZR=F",  unit: "cwt",    fallbackPrice: 15.20, fallbackChange: 0.10,   priceDivisor: 100, emoji: "🍚", description: "Rough Rice Futures (CBOT)" },
  cotton:       { symbol: "CT=F",  unit: "lb",     fallbackPrice: 0.82,  fallbackChange: -0.01,  priceDivisor: 100, emoji: "☁️", description: "Cotton #2 Futures (ICE)" },
};

const ONTARIO_CITIES = [
  // Ontario buyers
  { id: "toronto",      name: "Toronto",          lat: 43.6532, lng: -79.3832,  region: "Southern", population: 2731571, demandScore: 95, premium: 0.32, distanceMiles: 65,   siloFeePerBushel: 0.04, waitTimeHours: 2.5, marketCapacity: 120000 },
  { id: "ottawa",       name: "Ottawa",            lat: 45.4215, lng: -75.6972,  region: "Eastern",  population: 994837,  demandScore: 80, premium: 0.22, distanceMiles: 280,  siloFeePerBushel: 0.05, waitTimeHours: 2.0, marketCapacity: 60000  },
  { id: "hamilton",     name: "Hamilton",          lat: 43.2557, lng: -79.8711,  region: "Southern", population: 536917,  demandScore: 85, premium: 0.28, distanceMiles: 35,   siloFeePerBushel: 0.04, waitTimeHours: 1.5, marketCapacity: 80000  },
  { id: "london",       name: "London",            lat: 42.9849, lng: -81.2453,  region: "Southern", population: 422324,  demandScore: 70, premium: 0.18, distanceMiles: 80,   siloFeePerBushel: 0.05, waitTimeHours: 1.0, marketCapacity: 55000  },
  { id: "kitchener",    name: "Kitchener",         lat: 43.4516, lng: -80.4925,  region: "Southern", population: 256885,  demandScore: 75, premium: 0.20, distanceMiles: 20,   siloFeePerBushel: 0.04, waitTimeHours: 0.75, marketCapacity: 45000 },
  { id: "windsor",      name: "Windsor",           lat: 42.3149, lng: -83.0364,  region: "Southern", population: 217188,  demandScore: 60, premium: 0.12, distanceMiles: 175,  siloFeePerBushel: 0.06, waitTimeHours: 1.0, marketCapacity: 35000  },
  { id: "barrie",       name: "Barrie",            lat: 44.3894, lng: -79.6903,  region: "Central",  population: 153356,  demandScore: 55, premium: 0.14, distanceMiles: 90,   siloFeePerBushel: 0.05, waitTimeHours: 1.25, marketCapacity: 28000 },
  { id: "guelph",       name: "Guelph",            lat: 43.5448, lng: -80.2482,  region: "Southern", population: 132397,  demandScore: 78, premium: 0.22, distanceMiles: 12,   siloFeePerBushel: 0.04, waitTimeHours: 0.5, marketCapacity: 40000  },
  { id: "kingston",     name: "Kingston",          lat: 44.2312, lng: -76.4860,  region: "Eastern",  population: 132485,  demandScore: 65, premium: 0.16, distanceMiles: 220,  siloFeePerBushel: 0.05, waitTimeHours: 1.5, marketCapacity: 30000  },
  { id: "sudbury",      name: "Sudbury",           lat: 46.4917, lng: -80.9930,  region: "Northern", population: 92059,   demandScore: 40, premium: 0.08, distanceMiles: 280,  siloFeePerBushel: 0.07, waitTimeHours: 2.0, marketCapacity: 18000  },
  { id: "thunderbay",   name: "Thunder Bay",       lat: 48.3809, lng: -89.2477,  region: "Northern", population: 107909,  demandScore: 35, premium: 0.06, distanceMiles: 750,  siloFeePerBushel: 0.08, waitTimeHours: 3.0, marketCapacity: 22000  },
  { id: "peterborough", name: "Peterborough",      lat: 44.3091, lng: -78.3197,  region: "Central",  population: 83651,   demandScore: 62, premium: 0.16, distanceMiles: 120,  siloFeePerBushel: 0.05, waitTimeHours: 1.0, marketCapacity: 25000  },
  // National export hubs & interprovincial buyers
  { id: "montreal",     name: "Montréal, QC",      lat: 45.5017, lng: -73.5673,  region: "Quebec",   population: 1762949, demandScore: 82, premium: 0.26, distanceMiles: 350,  siloFeePerBushel: 0.06, waitTimeHours: 2.5, marketCapacity: 90000  },
  { id: "winnipeg",     name: "Winnipeg, MB",      lat: 49.8951, lng: -97.1384,  region: "Prairies", population: 778489,  demandScore: 72, premium: 0.20, distanceMiles: 1420, siloFeePerBushel: 0.07, waitTimeHours: 3.0, marketCapacity: 75000  },
  { id: "halifax_port", name: "Halifax Port, NS",  lat: 44.6488, lng: -63.5752,  region: "Export",   population: 403131,  demandScore: 88, premium: 0.42, distanceMiles: 1100, siloFeePerBushel: 0.12, waitTimeHours: 6.0, marketCapacity: 200000 },
  { id: "vancouver_port",name:"Vancouver Port, BC",lat: 49.2827, lng: -123.1207, region: "Export",   population: 675218,  demandScore: 92, premium: 0.52, distanceMiles: 2750, siloFeePerBushel: 0.15, waitTimeHours: 8.0, marketCapacity: 350000 },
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

function haversineDistanceMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number; displayName: string } | null> {
  try {
    const cleaned = address.replace(/,?\s*(canada|ca)\s*$/i, '').trim() || address;
    const hasOntario = /ontario|,\s*on\b/i.test(cleaned);
    const queryText = hasOntario ? cleaned : `${cleaned}, Ontario, Canada`;
    const params = new URLSearchParams({
      q: queryText,
      countrycodes: "ca",
      format: "json",
      limit: "1",
      addressdetails: "1",
    });
    const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
    const resp = await fetch(url, { headers: { "User-Agent": "AgriMatchAI/1.0 (agrimatch.app)" }, signal: AbortSignal.timeout(6000) });
    if (!resp.ok) return null;
    const data = await resp.json() as { lat: string; lon: string; display_name: string; address?: { road?: string; house_number?: string; city?: string; town?: string; village?: string; county?: string; state?: string; province?: string } }[];
    if (!data || data.length === 0) return null;
    const r = data[0];
    const addr = r.address;
    const state = addr?.state ?? addr?.province ?? "";
    if (state && !/ontario/i.test(state)) return null;
    const parts: string[] = [];
    if (addr?.house_number && addr?.road) parts.push(`${addr.house_number} ${addr.road}`);
    else if (addr?.road) parts.push(addr.road);
    const locality = addr?.city ?? addr?.town ?? addr?.village ?? addr?.county;
    if (locality) parts.push(locality);
    parts.push(state || "Ontario");
    const displayName = parts.join(", ");
    return { lat: parseFloat(r.lat), lng: parseFloat(r.lon), displayName };
  } catch {
    return null;
  }
}

async function fetchFarmForecast(lat: number, lng: number): Promise<{
  days: { date: string; label: string; tempMax: number; tempMin: number; precipitation: number; windMax: number; condition: string; score: number }[];
  bestDay: { date: string; label: string; reason: string } | null;
}> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weather_code&timezone=America%2FToronto&forecast_days=7`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!resp.ok) throw new Error("forecast failed");
    const data = await resp.json() as {
      daily: {
        time: string[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_sum: number[];
        wind_speed_10m_max: number[];
        weather_code: number[];
      };
    };
    const d = data.daily;
    const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const days = d.time.map((date, i) => {
      const code = d.weather_code[i];
      let condition = "Clear";
      if (code >= 95) condition = "Thunderstorm";
      else if (code >= 71) condition = "Snow";
      else if (code >= 61) condition = "Rain";
      else if (code >= 51) condition = "Drizzle";
      else if (code >= 45) condition = "Fog";
      else if (code >= 1) condition = "Partly Cloudy";

      const tempOk = d.temperature_2m_max[i] >= 3 && d.temperature_2m_max[i] <= 32;
      const precipOk = d.precipitation_sum[i] < 2;
      const windOk = d.wind_speed_10m_max[i] < 40;
      const clearOk = code < 61;

      let score = 0;
      if (tempOk) score += 30;
      if (precipOk) score += 35;
      if (windOk) score += 20;
      if (clearOk) score += 15;

      const dayOfWeek = DAY_NAMES[new Date(date + "T12:00:00").getDay()];
      return { date, label: dayOfWeek, tempMax: d.temperature_2m_max[i], tempMin: d.temperature_2m_min[i], precipitation: d.precipitation_sum[i], windMax: d.wind_speed_10m_max[i], condition, score };
    });

    const best = days.slice(0, 7).reduce((best, d) => d.score > best.score ? d : best, days[0]);
    let reason = "Clear skies and light winds";
    if (best.precipitation < 1 && best.windMax < 30) reason = "Dry and calm — ideal equipment conditions";
    else if (best.precipitation < 2) reason = "Minimal rain forecast";
    else if (best.windMax < 35) reason = "Manageable wind speeds";

    const dateObj = new Date(best.date + "T12:00:00");
    const fullLabel = dateObj.toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric" });

    return { days, bestDay: { date: best.date, label: fullLabel, reason } };
  } catch {
    return { days: [], bestDay: null };
  }
}

function calcProfitability(
  city: typeof ONTARIO_CITIES[0],
  marketPrice: number,
  quantity: number,
  fuelCostPerMile: number,
  laborCostPerBushel: number,
  travelAlert: boolean,
  distanceOverride?: number,
) {
  const effectivePrice = marketPrice + city.premium;
  const distanceMiles = distanceOverride ?? city.distanceMiles;
  const transportCost = distanceMiles * fuelCostPerMile * 2;
  const transportPerBushel = transportCost / quantity;
  const siloFees = city.siloFeePerBushel * quantity;
  const laborCost = laborCostPerBushel * quantity;
  const netRevenue = (effectivePrice - transportPerBushel - city.siloFeePerBushel - laborCostPerBushel) * quantity;

  // Score is based ONLY on city-specific factors (transport, premium, silo) — not production costs
  // which are identical for all cities and would collapse the spectrum to all-red if included.
  const revenueForScoring = (effectivePrice - transportPerBushel - city.siloFeePerBushel) * quantity;
  const maxRev = (marketPrice + 0.38) * quantity;
  const minRev = (marketPrice - 0.28) * quantity;
  const range = maxRev - minRev;
  let rawScore = range > 0 ? ((revenueForScoring - minRev) / range) * 100 : 50;
  if (travelAlert) rawScore -= 15;
  if (city.waitTimeHours > 2) rawScore -= 6;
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

router.get("/agrimatch/geocode", async (req, res) => {
  const address = req.query.address as string;
  if (!address || address.trim().length < 2) { res.status(400).json({ error: "Address required" }); return; }
  const result = await geocodeAddress(address.trim());
  if (!result) { res.status(404).json({ error: "Location not found in Ontario" }); return; }
  res.json(result);
});

router.get("/agrimatch/farm-forecast", async (req, res) => {
  const lat = parseFloat(req.query.lat as string);
  const lng = parseFloat(req.query.lng as string);
  if (isNaN(lat) || isNaN(lng)) { res.status(400).json({ error: "lat and lng required" }); return; }
  const forecast = await fetchFarmForecast(lat, lng);
  res.json(forecast);
});

router.post("/agrimatch/chat", async (req, res) => {
  const { messages, farmContext } = req.body as {
    messages: { role: "user" | "assistant"; content: string }[];
    farmContext?: Record<string, unknown>;
  };
  if (!messages || !Array.isArray(messages)) { res.status(400).json({ error: "messages required" }); return; }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const contextStr = farmContext ? JSON.stringify(farmContext, null, 2) : "No farm data loaded yet.";
  const systemPrompt = `You are AgriMatch AI, a farm advisor chatbot for Ontario grain farmers. You have access to the farmer's live market data, costs, and profitability analysis.

Current farm context:
${contextStr}

Answer questions conversationally and specifically. Always use numbers from the context when relevant. If asked about harvest timing, reference the 7-day forecast. If asked about selling strategy, reference the city profitability scores. Keep responses concise (2-4 sentences unless more detail is specifically requested). Speak directly to the farmer.`;

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 1024,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages,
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
    console.error("Chat error:", err);
    res.write(`data: ${JSON.stringify({ error: "AI unavailable" })}\n\n`);
    res.end();
  }
});

router.post("/agrimatch/calculate", async (req, res) => {
  const parseResult = CalculateProfitabilityBody.safeParse(req.body);
  if (!parseResult.success) { res.status(400).json({ error: "Invalid request" }); return; }

  const { crop, quantity, marketPrice, fuelCostPerMile, laborCostPerBushel = 0, farmLat, farmLng } = parseResult.data;

  const weatherPromises = ONTARIO_CITIES.map((c) => fetchOpenMeteoWeather(c.lat, c.lng));
  const weathers = await Promise.all(weatherPromises);

  const results = ONTARIO_CITIES.map((city, i) => {
    const weather = weathers[i];
    const demandLevel = city.demandScore >= 75 ? "high" : city.demandScore >= 55 ? "medium" : "low";
    const distanceOverride = (farmLat && farmLng) ? Math.round(haversineDistanceMiles(farmLat, farmLng, city.lat, city.lng)) : undefined;
    const calc = calcProfitability(city, marketPrice, quantity, fuelCostPerMile, laborCostPerBushel, weather.travelAlert, distanceOverride);
    const harvestRecommendation = getHarvestRecommendation(weather);
    return {
      city: {
        ...city,
        distanceMiles: distanceOverride ?? city.distanceMiles,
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

router.get("/agrimatch/all-price-history", async (req, res) => {
  const crops = Object.keys(CROP_CONFIG);
  const period1 = new Date(Date.now() - 32 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const period2 = new Date().toISOString().split('T')[0];

  const histories = await Promise.all(
    crops.map(async (crop) => {
      const config = CROP_CONFIG[crop];
      try {
        const yf = await getYFInstance();
        const raw = await yf.historical(config.symbol, { period1, period2, interval: '1d' });
        const closes = (raw as Array<{ date: Date; close: number; adjClose?: number }>)
          .map(r => ({
            date: r.date.toISOString().split('T')[0],
            close: Math.round(((r.adjClose ?? r.close) / config.priceDivisor) * 10000) / 10000,
          }))
          .filter(r => r.close > 0)
          .slice(-30);
        return [crop, closes];
      } catch {
        return [crop, []];
      }
    })
  );
  res.json(Object.fromEntries(histories));
});

router.get("/agrimatch/all-commodity-prices", async (req, res) => {
  const crops = Object.keys(CROP_CONFIG);
  const prices = await Promise.all(
    crops.map(async (crop) => {
      const config = CROP_CONFIG[crop];
      const liveData = await fetchYahooFinancePrice(config.symbol);
      const rawPrice = liveData?.price ?? (config.fallbackPrice * config.priceDivisor);
      const rawChange = liveData?.change ?? config.fallbackChange;
      const rawChangePercent = liveData?.changePercent ?? (config.fallbackChange / config.fallbackPrice) * 100;
      const price = rawPrice / config.priceDivisor;
      const change = rawChange / config.priceDivisor;
      return {
        crop,
        symbol: config.symbol,
        price: Math.round(price * 10000) / 10000,
        unit: config.unit,
        change: Math.round(change * 10000) / 10000,
        changePercent: Math.round(rawChangePercent * 100) / 100,
        lastUpdated: new Date().toISOString(),
        emoji: config.emoji,
        description: config.description,
      };
    })
  );
  res.json(prices);
});

router.post("/agrimatch/scenarios", async (req, res) => {
  const { crop, quantity, baseMarketPrice, fuelCostPerMile, laborCostPerBushel = 0 } = req.body as {
    crop: string;
    quantity: number;
    baseMarketPrice: number;
    fuelCostPerMile: number;
    laborCostPerBushel?: number;
  };
  if (!crop || !quantity || !baseMarketPrice || !fuelCostPerMile) {
    res.status(400).json({ error: "crop, quantity, baseMarketPrice, fuelCostPerMile required" }); return;
  }

  const SCENARIO_DELTAS = {
    bear: -0.15,
    base: 0,
    bull: 0.15,
  };

  const weatherPromises = ONTARIO_CITIES.map((c) => fetchOpenMeteoWeather(c.lat, c.lng));
  const weathers = await Promise.all(weatherPromises);

  const scenarios: Record<string, { marketPrice: number; topCity: string; topScore: number; topNetRevenue: number; totalRevenue: number; results: { cityId: string; cityName: string; netRevenue: number; profitabilityScore: number }[] }> = {};

  for (const [label, delta] of Object.entries(SCENARIO_DELTAS)) {
    const scenarioPrice = Math.max(0, baseMarketPrice * (1 + delta));
    const results = ONTARIO_CITIES.map((city, i) => {
      const calc = calcProfitability(city, scenarioPrice, quantity, fuelCostPerMile, laborCostPerBushel, weathers[i].travelAlert);
      return { cityId: city.id, cityName: city.name, netRevenue: Math.round(calc.netRevenue * 100) / 100, profitabilityScore: calc.profitabilityScore };
    }).sort((a, b) => b.profitabilityScore - a.profitabilityScore);

    const top = results[0];
    scenarios[label] = {
      marketPrice: Math.round(scenarioPrice * 10000) / 10000,
      topCity: top.cityName,
      topScore: top.profitabilityScore,
      topNetRevenue: top.netRevenue,
      totalRevenue: Math.round(scenarioPrice * quantity * 100) / 100,
      results,
    };
  }

  res.json({ crop, quantity, baseMarketPrice, scenarios });
});

router.post("/agrimatch/market-intelligence", async (req, res) => {
  const { prices } = req.body as { prices: Array<{ crop: string; price: number; unit: string; changePercent: number; emoji: string }> };
  if (!prices?.length) { res.status(400).json({ error: "prices array required" }); return; }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const priceLines = prices.map(p =>
    `${p.emoji ?? ""} ${p.crop.replace("_", " ")}: $${p.price.toFixed(2)}/${p.unit} (${p.changePercent >= 0 ? "+" : ""}${p.changePercent.toFixed(2)}% today)`
  ).join("\n");

  const systemPrompt = `You are an expert agricultural commodity analyst embedded in AgriMatch, an Ontario farm profitability tool. Provide a concise, sharp market intelligence briefing. Format your response in 4 clearly labelled sections:\n\n**What's Moving Markets Today** (2 sentences — macro drivers of today's price action)\n\n**Top Opportunity** (1-2 sentences — which single crop or buyer offers the best position right now and why)\n\n**Risk to Watch** (1-2 sentences — biggest near-term threat to profitability, name it clearly)\n\n**Your Action This Week** (1 bold, concrete recommendation an Ontario farmer can act on in the next 7 days)\n\nUse plain English. No jargon. Be direct and data-driven. Reference the exact prices given. Total: 120-160 words.`;

  const userMessage = `Today's live commodity prices (${new Date().toLocaleDateString("en-CA")}):\n${priceLines}\n\nGive me a market intelligence briefing for an Ontario grain farmer.`;

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 512,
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
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err?.message ?? "AI analysis unavailable" })}\n\n`);
    res.end();
  }
});

router.post("/agrimatch/crop-optimizer", async (req, res) => {
  const { acres, costPerAcre, fuelCostPerMile, rankings } = req.body as {
    acres: number;
    costPerAcre: number;
    fuelCostPerMile: number;
    rankings: Array<{
      crop: string; price: number; yieldPerAcre: number; grossRevenue: number;
      productionCost: number; netProfit: number; profitPerAcre: number;
      rank: number; peakMonths: string; changePercent: number; ontarioRelevant: boolean;
    }>;
  };

  if (!rankings?.length) { res.status(400).json({ error: "rankings required" }); return; }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const ontarioRankings = rankings.filter(r => r.ontarioRelevant);
  const rankLines = ontarioRankings.map((r, i) =>
    `#${i + 1} ${r.crop}: $${r.price.toFixed(2)}/bu · ${r.yieldPerAcre} bu/ac · Net profit ${r.netProfit >= 0 ? '+' : ''}$${r.netProfit.toLocaleString()} ($${r.profitPerAcre.toFixed(0)}/ac) · Peak: ${r.peakMonths} · Today: ${r.changePercent >= 0 ? '+' : ''}${r.changePercent.toFixed(2)}%`
  ).join("\n");

  const today = new Date();
  const monthName = today.toLocaleString('en-CA', { month: 'long' });

  const systemPrompt = `You are an expert Ontario grain market strategist embedded in AgriMatch AI. An Ontario farmer wants to know which crop gives them the best profitability right now and what to plan for next season. Speak like a trusted advisor — specific, grounded, and direct. Use exact dollar amounts from the data provided. Format in exactly 4 sections with bold headers:\n\n**Best Crop Right Now** — name the #1 ranked crop, give the net profit figure, explain why it's leading today using price movement and market conditions.\n\n**Optimal Sell Timing** — for the top 2 crops, when in the season should they sell? Reference the peak months and how far away they are from ${monthName}. Give a concrete "sell X% now, hold Y% until" split recommendation.\n\n**Key Risk to Watch** — one specific risk (weather, global supply, currency) that could shift these rankings, and which crop is most exposed.\n\n**Next Season Strategy** — given current price trends and seasonal cycles, which crop should this farmer consider planting more of next spring and why?\n\nBe direct. Reference dollar amounts. Total: 180-220 words.`;

  const userMessage = `Farm: ${acres} acres · $${costPerAcre}/acre production cost · $${fuelCostPerMile}/mile fuel · Analysis date: ${monthName} ${today.getFullYear()}\n\nCrop rankings by net profit on ${acres} acres:\n${rankLines}\n\nProvide crop optimization strategy.`;

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 600,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      stream: true,
    });
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) res.write(`data: ${JSON.stringify({ text: content })}\n\n`);
    }
    res.write(`data: [DONE]\n\n`);
    res.end();
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err?.message ?? "AI unavailable" })}\n\n`);
    res.end();
  }
});

export default router;
