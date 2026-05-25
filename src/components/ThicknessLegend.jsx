import React from 'react';

export default function ThicknessLegend({
  thicknesses = [],
  onClose
}) {
  if (!thicknesses || thicknesses.length === 0) return null;

  return (
    <div className="absolute bottom-12 md:bottom-16 right-4 z-40 w-48 sm:w-56 bg-[#1b1c1f]/95 backdrop-blur-xl border border-[#2c2e31] p-3.5 rounded-2xl shadow-2xl embossed-panel font-exo animate-slide-in pointer-events-auto">
      {/* Cabecera de la Leyenda */}
      <div className="flex items-center justify-between pb-2 border-b border-[#2c2e31]/60 mb-2.5">
        <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest block font-mono">
          Espesores (.3dm)
        </span>
        <button
          onClick={onClose}
          className="text-zinc-500 hover:text-rose-450 active:scale-90 transition-transform p-0.5"
          title="Desactivar Analizador"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Listado de Espesores */}
      <div className="space-y-2">
        {thicknesses.map((item) => (
          <div key={item.thickness} className="flex items-center justify-between py-1 border-b border-dashed border-[#2c2e31]/30 last:border-0">
            <div className="flex items-center space-x-2.5 truncate">
              {/* Círculo de color en relieve */}
              <div 
                className="w-3.5 h-3.5 rounded-full flex-shrink-0"
                style={{ 
                  backgroundColor: item.color,
                  boxShadow: `inset 1px 1px 2px rgba(255,255,255,0.25), 1.5px 1.5px 3px rgba(0,0,0,0.4)`
                }}
              />
              <span className="text-xs font-black text-white font-mono embossed-text leading-none">
                {item.thickness.toFixed(1)} mm
              </span>
            </div>
            {/* Pequeña etiqueta de despiece técnico */}
            <span className="text-[8px] bg-[#121315] border border-[#2c2e31] text-zinc-500 px-1.5 py-0.5 rounded font-black tracking-wider uppercase font-mono leading-none">
              {item.thickness === 18 ? 'Placa Core' : item.thickness === 3 ? 'Trasera' : 'Tablero'}
            </span>
          </div>
        ))}
      </div>
      
      {/* Sello Técnico */}
      <div className="text-[8px] text-zinc-500 font-mono font-bold mt-3 text-center uppercase tracking-wider bg-[#121315]/50 py-1 rounded-lg border border-[#2c2e31]/40 shadow-inner">
        Thickness Analyzer active
      </div>
    </div>
  );
}
