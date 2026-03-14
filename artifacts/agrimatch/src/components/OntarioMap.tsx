import React, { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip, Marker, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CityResult, OntarioCity } from '@workspace/api-client-react';

interface FarmLocation {
  lat: number;
  lng: number;
  displayName: string;
}

interface OntarioMapProps {
  cities: OntarioCity[];
  results: CityResult[] | undefined;
  onCityClick: (city: OntarioCity, result?: CityResult) => void;
  selectedCityId?: string;
  farmLocation?: FarmLocation | null;
}

function scoreToColor(score: number): string {
  const s = Math.max(0, Math.min(100, score));
  const hue = (s / 100) * 120;
  const saturation = 80 + (s / 100) * 10;
  const lightness = 42 + (Math.abs(s - 50) / 50) * 5;
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

function demandToColor(demandLevel: string, demandScore: number): string {
  if (demandLevel === 'high') return scoreToColor(75 + (demandScore - 75) * 0.8);
  if (demandLevel === 'medium') return scoreToColor(35 + (demandScore / 100) * 30);
  return scoreToColor(5 + (demandScore / 40) * 20);
}

function getMarkerRadius(population: number, isSelected: boolean): number {
  let base = 8;
  if (population > 2000000) base = 20;
  else if (population > 800000) base = 16;
  else if (population > 400000) base = 14;
  else if (population > 150000) base = 12;
  else if (population > 80000) base = 10;
  return isSelected ? base + 4 : base;
}

function getWeatherIcon(condition: string): string {
  if (condition.includes('Thunder')) return '⛈';
  if (condition.includes('Snow')) return '❄️';
  if (condition.includes('Rain')) return '🌧';
  if (condition.includes('Drizzle')) return '🌦';
  if (condition.includes('Fog')) return '🌫';
  if (condition.includes('Cloudy')) return '⛅';
  return '☀️';
}

const farmIcon = L.divIcon({
  className: '',
  html: `<div style="
    position: relative;
    width: 44px; height: 44px;
    display: flex; align-items: center; justify-content: center;
  ">
    <div style="
      position: absolute; inset: 0;
      border-radius: 50%;
      border: 3px solid #16a34a;
      animation: farm-pulse 2s ease-in-out infinite;
      opacity: 0.5;
    "></div>
    <div style="
      width: 36px; height: 36px;
      border-radius: 50%;
      background: white;
      border: 3px solid #16a34a;
      box-shadow: 0 2px 12px rgba(22,163,74,0.35), 0 0 0 4px rgba(22,163,74,0.12);
      display: flex; align-items: center; justify-content: center;
      font-size: 18px;
      z-index: 2;
    ">🏠</div>
  </div>`,
  iconSize: [44, 44],
  iconAnchor: [22, 22],
  tooltipAnchor: [0, -24],
});

function FitBoundsToFarm({ farmLocation, top3Cities }: { farmLocation: FarmLocation; top3Cities: CityResult[] }) {
  const map = useMap();
  useEffect(() => {
    const points: L.LatLngExpression[] = [[farmLocation.lat, farmLocation.lng]];
    top3Cities.forEach(cr => points.push([cr.city.lat, cr.city.lng]));
    if (points.length > 0) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 9, animate: true, duration: 0.8 });
    }
  }, [farmLocation.lat, farmLocation.lng, top3Cities.map(c => c.city.id).join(',')]);
  return null;
}

export function OntarioMap({ cities, results, onCityClick, selectedCityId, farmLocation }: OntarioMapProps) {
  const sortedResults = results
    ? [...results].sort((a, b) => b.profitabilityScore - a.profitabilityScore)
    : [];
  const top3Cities = sortedResults.slice(0, 3);

  return (
    <div className="relative w-full h-full">
      <div className="absolute top-5 left-5 z-[400] pointer-events-none">
        <div className="px-5 py-4 rounded-2xl shadow-xl border border-border/50 bg-card/90 backdrop-blur-md">
          <h2 className="text-2xl font-display font-bold text-foreground">Ontario Demand Map</h2>
          <p className="text-sm text-muted-foreground">Click any city to view net revenue breakdown</p>
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            {cities.length} Cities Analyzed
          </div>
          {farmLocation && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
              <span>🏠</span>
              <span className="truncate max-w-[200px]">{farmLocation.displayName}</span>
            </div>
          )}
        </div>
      </div>

      <MapContainer
        center={[45.5, -79.5]}
        zoom={6}
        style={{ height: '100%', width: '100%', zIndex: 0 }}
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">CartoDB</a>'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        />

        {farmLocation && (
          <FitBoundsToFarm farmLocation={farmLocation} top3Cities={top3Cities} />
        )}

        {farmLocation && top3Cities.length > 0 && top3Cities.map((cr, i) => (
          <Polyline
            key={`line-${cr.city.id}`}
            positions={[
              [farmLocation.lat, farmLocation.lng],
              [cr.city.lat, cr.city.lng],
            ]}
            pathOptions={{
              color: i === 0 ? '#16a34a' : i === 1 ? '#3b82f6' : '#a855f7',
              weight: i === 0 ? 2.5 : 2,
              dashArray: '8 6',
              opacity: i === 0 ? 0.7 : 0.45,
            }}
          />
        ))}

        {cities.map(city => {
          const result = results?.find(r => r.city.id === city.id);
          const isSelected = city.id === selectedCityId;
          const hasAlert = city.weather?.travelAlert;

          const score = result?.profitabilityScore ?? null;
          const color = score !== null
            ? scoreToColor(score)
            : demandToColor(city.demandLevel, city.demandScore);

          const radius = getMarkerRadius(city.population, isSelected);

          return (
            <CircleMarker
              key={city.id}
              center={[city.lat, city.lng]}
              radius={radius}
              pathOptions={{
                fillColor: color,
                fillOpacity: isSelected ? 1 : 0.88,
                color: isSelected ? '#ffffff' : hasAlert ? '#f59e0b' : 'rgba(255,255,255,0.7)',
                weight: isSelected ? 3 : hasAlert ? 2.5 : 1.5,
              }}
              eventHandlers={{
                click: () => onCityClick(city, result)
              }}
            >
              <Tooltip className="agrimatch-tooltip" direction="top" offset={[0, -radius - 4]} opacity={1}>
                <div style={{ minWidth: 140 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>{city.name}</div>
                  {result ? (
                    <div style={{ fontSize: 11 }}>
                      <span style={{ fontWeight: 600, color }}>Score {result.profitabilityScore}/100 — {result.scoreLabel}</span>
                      <br />
                      Net ${result.netRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </div>
                  ) : (
                    <div style={{ fontSize: 11, color: '#888' }}>
                      Demand: <span style={{ textTransform: 'capitalize', color }}>{city.demandLevel}</span>
                    </div>
                  )}
                  {city.weather && (
                    <div style={{ fontSize: 10, marginTop: 3, color: '#666' }}>
                      {getWeatherIcon(city.weather.condition)} {city.weather.temperature}°C · {city.weather.condition}
                      {hasAlert && <span style={{ color: '#f59e0b', fontWeight: 600 }}> ⚠ Travel Alert</span>}
                    </div>
                  )}
                </div>
              </Tooltip>
            </CircleMarker>
          );
        })}

        {farmLocation && (
          <Marker
            position={[farmLocation.lat, farmLocation.lng]}
            icon={farmIcon}
            zIndexOffset={1000}
          >
            <Tooltip
              className="agrimatch-tooltip farm-tooltip"
              direction="top"
              offset={[0, -4]}
              opacity={1}
              permanent
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 800, fontSize: 12, color: '#16a34a', letterSpacing: '0.02em' }}>YOUR FARM</div>
                <div style={{ fontSize: 10, color: '#555', marginTop: 1, maxWidth: 180 }}>{farmLocation.displayName}</div>
              </div>
            </Tooltip>
          </Marker>
        )}
      </MapContainer>

      <style dangerouslySetInnerHTML={{ __html: `
        .leaflet-container { font-family: inherit; }
        .agrimatch-tooltip.leaflet-tooltip {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.12);
          padding: 8px 12px;
          color: #111;
          font-family: inherit;
        }
        .agrimatch-tooltip.leaflet-tooltip-top:before {
          border-top-color: #e5e7eb;
        }
        .farm-tooltip.leaflet-tooltip {
          background: white;
          border: 2px solid #16a34a;
          border-radius: 10px;
          box-shadow: 0 4px 16px rgba(22,163,74,0.2);
          padding: 6px 10px;
        }
        .farm-tooltip.leaflet-tooltip-top:before {
          border-top-color: #16a34a;
        }
        @keyframes farm-pulse {
          0%, 100% { transform: scale(1); opacity: 0.5; }
          50% { transform: scale(1.5); opacity: 0; }
        }
        @keyframes travel-ring {
          0% { stroke-width: 2; stroke-opacity: 1; r: 0; }
          80% { stroke-width: 6; stroke-opacity: 0.15; }
          100% { stroke-width: 6; stroke-opacity: 0; }
        }
      ` }} />
    </div>
  );
}
