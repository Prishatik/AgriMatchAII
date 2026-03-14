import React from 'react';
import { Cloud, Sun, CloudRain, Snowflake, Wind, AlertTriangle } from 'lucide-react';
import { WeatherData } from '@workspace/api-client-react';

interface WeatherBadgeProps {
  weather: WeatherData;
}

export function WeatherBadge({ weather }: WeatherBadgeProps) {
  const getWeatherIcon = (condition: string) => {
    const c = condition.toLowerCase();
    if (c.includes('rain')) return <CloudRain className="w-5 h-5 text-blue-400" />;
    if (c.includes('snow') || c.includes('ice')) return <Snowflake className="w-5 h-5 text-sky-300" />;
    if (c.includes('cloud')) return <Cloud className="w-5 h-5 text-gray-400" />;
    if (c.includes('wind')) return <Wind className="w-5 h-5 text-teal-300" />;
    return <Sun className="w-5 h-5 text-amber-400" />;
  };

  return (
    <div className="flex flex-col gap-2 p-3 bg-secondary/30 rounded-xl border border-border/50">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {getWeatherIcon(weather.condition)}
          <span className="font-medium text-sm capitalize">{weather.condition}</span>
        </div>
        <div className="text-lg font-display font-semibold">
          {weather.temperature}°C
        </div>
      </div>
      
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Wind className="w-3 h-3" />
          {weather.windSpeed} km/h
        </span>
        {weather.precipitation > 0 && (
          <span className="flex items-center gap-1">
            <CloudRain className="w-3 h-3" />
            {weather.precipitation} mm
          </span>
        )}
      </div>

      {weather.travelAlert && (
        <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-amber-500 bg-amber-500/10 p-1.5 rounded-md">
          <AlertTriangle className="w-3.5 h-3.5" />
          Travel Risk Detected
        </div>
      )}
    </div>
  );
}
