import React from 'react';

export default function MeasureToolbar({ 
  isActive, 
  onToggleActive, 
  measurementData, 
  onClear 
}) {
  const { points = [], distance = null } = measurementData || {};

  return (
    <div className="flex flex-col items-start space-y-2 animate-fade-in w-full font-exo">
      {/* Botones de Control Principal */}
      <div className="flex bg-[#1b1c1f] p-1.5 border border-[#2c2e31] rounded-2xl shadow-2xl space-x-1.5 w-full">
        {/* Toggle del Medidor */}
        <button
          onClick={onToggleActive}
          title="Herramienta de Medición (Cotas)"
          className={`flex-1 flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-bold select-none transition-all duration-150 ${
            isActive
              ? 'embossed-button-active text-white font-bold'
              : 'text-zinc-400 hover:text-white bg-[#2c2e31] border border-[#3f4247]/70 embossed-button'
          }`}
        >
          <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
          <span className="hidden sm:inline">{isActive ? 'Regla Activa' : 'Medir'}</span>
        </button>

        {/* Limpiar mediciones si existen puntos */}
        {points.length > 0 && (
          <button
            onClick={onClear}
            title="Borrar Medidas"
            className="flex items-center justify-center p-2.5 rounded-xl text-zinc-400 hover:text-rose-400 bg-[#2c2e31] border border-[#3f4247]/70 embossed-button active:scale-95 transition-all duration-150"
          >
            <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-4v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </div>

      {/* Tarjeta de Información y Distancia Dinámica */}
      {isActive && (
        <div className="w-full bg-[#1b1c1f] border border-[#2c2e31] p-4 rounded-2xl shadow-2xl pointer-events-auto flex flex-col space-y-2.5 embossed-panel">
          {/* Cabecera */}
          <div className="flex items-center justify-between text-[9px] font-bold text-zinc-550 uppercase tracking-wider">
            <span>Calibrador Digital</span>
            <span className="text-[#0084ff] flex items-center space-x-1 font-black tracking-widest">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0084ff] animate-pulse" />
              <span>SNAP ACTIVO</span>
            </span>
          </div>

          {/* Estado de Puntos */}
          {points.length === 0 && (
            <p className="text-xs text-zinc-400 leading-relaxed font-medium">
              Toca un vértice de la geometría para fijar el <span className="text-white font-bold">Punto 1</span>.
            </p>
          )}

          {points.length === 1 && (
            <div className="flex flex-col space-y-1">
              <div className="flex items-center space-x-2 text-xs">
                <span className="w-2 h-2 rounded-full bg-[#0084ff] shadow-[0_0_8px_rgba(0,132,255,0.6)]" />
                <span className="text-zinc-200 font-bold">Punto 1 fijado</span>
                {points[0].snapped && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#2c2e31] border border-[#0084ff]/40 text-[#0084ff] font-extrabold font-mono">
                    VERTEX SNAP
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Toca otro punto para calcular la distancia en milímetros.
              </p>
            </div>
          )}

          {points.length === 2 && (
            <div className="flex flex-col space-y-2.5">
              {/* Desglose de puntos */}
              <div className="grid grid-cols-2 gap-1 text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
                <div className="flex items-center space-x-1.5 truncate">
                  <span className={`w-1.5 h-1.5 rounded-full ${points[0].snapped ? 'bg-[#0084ff]' : 'bg-[#a1a1aa]'}`} />
                  <span className="truncate">P1: {points[0].snapped ? 'Vértice' : 'Superficie'}</span>
                </div>
                <div className="flex items-center space-x-1.5 truncate">
                  <span className={`w-1.5 h-1.5 rounded-full ${points[1].snapped ? 'bg-[#0084ff]' : 'bg-[#a1a1aa]'}`} />
                  <span className="truncate">P2: {points[1].snapped ? 'Vértice' : 'Superficie'}</span>
                </div>
              </div>

              {/* Resultado de la distancia */}
              <div className="bg-[#121315] border border-[#2c2e31] p-3 rounded-xl flex flex-col items-center justify-center shadow-inner">
                <span className="text-[9px] text-[#b0b7c3] uppercase tracking-widest font-black mb-0.5">Distancia</span>
                <span className="text-xl font-black text-white font-mono tracking-tight embossed-text">
                  {distance !== null ? `${distance.toFixed(2)} mm` : '--'}
                </span>
                {distance !== null && (
                  <span className="text-[9px] text-zinc-500 font-mono mt-0.5">
                    ({(distance / 10).toFixed(2)} cm / {(distance / 1000).toFixed(4)} m)
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
