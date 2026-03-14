import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { CityResult, OntarioCity } from '@workspace/api-client-react';

// Fix for default markers if they were used, though we are using CircleMarker
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});

interface OntarioMapProps {
  cities: OntarioCity[];
  results: CityResult[] | undefined;
  onCityClick: (city: OntarioCity, result?: CityResult) => void;
  selectedCityId?: string;
}

export function OntarioMap({ cities, results, onCityClick, selectedCityId }: OntarioMapProps) {
  const getMarkerColor = (city: OntarioCity, result?: CityResult) => {
    if (result) {
      if (result.profitabilityScore >= 75) return '#10b981'; // Emerald
      if (result.profitabilityScore >= 50) return '#f59e0b'; // Amber
      return '#ef4444'; // Red
    }
    
    // Fallback to demandLevel
    if (city.demandLevel === 'high') return '#10b981';
    if (city.demandLevel === 'medium') return '#f59e0b';
    return '#ef4444';
  };

  const getMarkerRadius = (population: number, isSelected: boolean) => {
    let base = 8;
    if (population > 500000) base = 16;
    else if (population > 100000) base = 12;
    else if (population > 50000) base = 10;
    
    return isSelected ? base + 4 : base;
  };

  return (
    <div className="relative w-full h-full">
      {/* Overlay Header */}
      <div className="absolute top-6 left-6 z-[400] pointer-events-none">
        <div className="glass-card px-5 py-4 rounded-2xl shadow-xl border-border/50 bg-card/90 backdrop-blur-md">
          <h2 className="text-2xl font-display font-bold text-foreground">Ontario Demand Map</h2>
          <p className="text-sm text-muted-foreground">Click any city to view net revenue breakdown</p>
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            {cities.length} Cities Analyzed
          </div>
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
        
        {cities.map(city => {
          const result = results?.find(r => r.city.id === city.id);
          const isSelected = city.id === selectedCityId;
          const color = getMarkerColor(city, result);
          const hasAlert = city.weather?.travelAlert;

          return (
            <CircleMarker
              key={city.id}
              center={[city.lat, city.lng]}
              radius={getMarkerRadius(city.population, isSelected)}
              pathOptions={{
                fillColor: color,
                fillOpacity: isSelected ? 1 : 0.85,
                color: isSelected ? '#fff' : 'white',
                weight: isSelected ? 3 : 2,
                className: hasAlert ? 'travel-alert-pulse' : ''
              }}
              eventHandlers={{
                click: () => onCityClick(city, result)
              }}
            >
              <Tooltip className="custom-tooltip" direction="top" offset={[0, -10]} opacity={1}>
                <div className="font-sans px-1">
                  <div className="font-bold text-sm text-foreground">{city.name}</div>
                  {result ? (
                    <div className="text-xs mt-1 font-semibold">
                      Score: <span style={{ color }}>{Math.round(result.profitabilityScore)}</span>
                    </div>
                  ) : (
                    <div className="text-xs mt-1 text-muted-foreground capitalize">
                      Demand: {city.demandLevel}
                    </div>
                  )}
                  {city.weather && (
                    <div className="text-[10px] mt-1 text-muted-foreground flex items-center gap-1">
                      {city.weather.temperature}°C • {city.weather.condition}
                    </div>
                  )}
                </div>
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {/* Global styles for leaflet overrides & pulsing */}
      <style dangerouslySetInnerHTML={{ __html: `
        .leaflet-container { font-family: inherit; background: var(--background); }
        .custom-tooltip { background: var(--card); border: 1px solid var(--border); border-radius: 8px; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); color: var(--foreground); }
        .leaflet-tooltip-top:before { border-top-color: var(--border); }
        @keyframes alert-pulse {
          0% { stroke-width: 2; stroke-opacity: 1; }
          50% { stroke-width: 8; stroke-opacity: 0.3; stroke: #f59e0b; }
          100% { stroke-width: 2; stroke-opacity: 1; }
        }
        .travel-alert-pulse {
          animation: alert-pulse 2s infinite;
        }
      ` }} />
    </div>
  );
}
