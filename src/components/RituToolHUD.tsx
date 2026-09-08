import React from 'react';
import { ReminderItem, WeatherCardData } from '../types';
import { CloudSun, Bell, CheckCircle2 } from 'lucide-react';

interface RituToolHUDProps {
  weather: WeatherCardData | null;
  reminders: ReminderItem[];
}

export const RituToolHUD: React.FC<RituToolHUDProps> = ({ weather, reminders }) => {
  if (!weather && reminders.length === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-4 right-4 md:left-auto md:right-8 md:w-80 flex flex-col gap-3 z-30 pointer-events-auto">
      {/* Weather Card HUD */}
      {weather && (
        <div className="p-4 rounded-3xl bg-white/5 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-black/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#FF4E00]/20 text-[#FF4E00]">
              <CloudSun className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] text-white/40 uppercase font-bold tracking-widest">
                {weather.location} Weather
              </p>
              <p className="text-lg font-bold text-white/90">{weather.temp}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-[#FF4E00]">{weather.condition}</p>
            {weather.humidity && (
              <p className="text-[10px] text-white/40">Humidity: {weather.humidity}</p>
            )}
          </div>
        </div>
      )}

      {/* Reminders List HUD */}
      {reminders.length > 0 && (
        <div className="p-4 rounded-3xl bg-white/5 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-black/80">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#FF4E00]" />
              <span className="text-xs font-bold text-white/90 uppercase tracking-widest">
                Active Notes & Reminders
              </span>
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FF4E00]/20 text-[#FF4E00]">
              {reminders.length}
            </span>
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {reminders.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#FF4E00]" />
                  <span className="text-white/80 font-medium">{item.text}</span>
                </div>
                {item.time && <span className="text-[10px] text-[#FF4E00]">{item.time}</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

