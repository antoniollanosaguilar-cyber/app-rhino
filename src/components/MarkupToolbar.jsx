import React from 'react';

export default function MarkupToolbar({
  activeColor,
  setActiveColor,
  strokeWidth,
  setStrokeWidth,
  onUndo,
  onClear,
  onSave,
  onClose,
  canUndo
}) {
  const colors = [
    { name: 'Rojo', value: '#ef4444', border: 'border-red-500', shadow: 'shadow-red-500/45' },
    { name: 'Amarillo', value: '#f59e0b', border: 'border-amber-500', shadow: 'shadow-amber-500/45' },
    { name: 'Cian', value: '#06b6d4', border: 'border-cyan-500', shadow: 'shadow-cyan-500/45' },
    { name: 'Blanco', value: '#ffffff', border: 'border-white', shadow: 'shadow-white/45' }
  ];

  return (
    <div className="fixed bottom-16 md:bottom-6 left-1/2 transform -translate-x-1/2 z-50 flex flex-col items-center space-y-2 select-none animate-slide-in pointer-events-auto">
      {/* Indicador superior flotante sutil */}
      <div className="bg-[#121315]/85 backdrop-blur-md px-3.5 py-1 rounded-full border border-[#2c2e31] text-[9px] font-black text-rose-500 tracking-widest uppercase shadow-lg flex items-center space-x-1">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
        <span>MODO DIBUJO Y MARCADO ROJO</span>
      </div>

      {/* Panel Principal Neomórfico */}
      <div className="flex flex-wrap items-center bg-[#1b1c1f]/95 backdrop-blur-xl border border-[#2c2e31] p-2.5 rounded-2xl shadow-2xl embossed-panel space-x-3.5 max-w-[95vw] xs:max-w-md sm:max-w-xl">
        
        {/* Selector de Colores */}
        <div className="flex items-center space-x-2 border-r border-[#2c2e31] pr-3.5">
          {colors.map((color) => {
            const isSelected = activeColor === color.value;
            return (
              <button
                key={color.value}
                onClick={() => setActiveColor(color.value)}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 focus:outline-none ${
                  isSelected 
                    ? `scale-110 ring-2 ring-offset-2 ring-offset-[#1b1c1f] ring-${color.value === '#ffffff' ? 'white' : 'blue-500'} ${color.shadow} shadow-lg` 
                    : 'hover:scale-105 opacity-70 hover:opacity-100'
                }`}
                style={{ 
                  backgroundColor: color.value,
                  boxShadow: isSelected ? `0 0 12px ${color.value}80` : 'none'
                }}
                title={`Pincel ${color.name}`}
              />
            );
          })}
        </div>

        {/* Tamaño del Pincel (Slider) */}
        <div className="flex items-center space-x-2 border-r border-[#2c2e31] pr-3.5 py-1">
          <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest font-mono">
            {strokeWidth}px
          </span>
          <input
            type="range"
            min="2"
            max="12"
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(parseInt(e.target.value))}
            className="w-16 sm:w-24 h-1.5 rounded-lg appearance-none cursor-pointer bg-[#121315] shadow-inner focus:outline-none"
            style={{
              background: `linear-gradient(to right, #0084ff 0%, #0084ff ${(strokeWidth - 2) * 10}%, #121315 ${(strokeWidth - 2) * 10}%, #121315 100%)`
            }}
          />
        </div>

        {/* Botones de Acción */}
        <div className="flex items-center space-x-1.5">
          {/* Deshacer (Undo) */}
          <button
            onClick={onUndo}
            disabled={!canUndo}
            title="Deshacer trazo"
            className={`p-2 rounded-xl border border-transparent transition-all duration-150 embossed-button flex items-center justify-center ${
              !canUndo ? 'opacity-40 pointer-events-none' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <svg className="w-4 h-4 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
          </button>

          {/* Borrar Todo (Clear) */}
          <button
            onClick={onClear}
            title="Limpiar todo"
            className="p-2 rounded-xl border border-transparent text-zinc-300 hover:text-rose-450 transition-all duration-150 embossed-button flex items-center justify-center"
          >
            <svg className="w-4 h-4 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-4v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>

          {/* Guardar Captura (Save) */}
          <button
            onClick={onSave}
            title="Guardar imagen combinada (WebGL + Dibujo)"
            className="p-2 rounded-xl border border-transparent text-zinc-300 hover:text-[#0084ff] transition-all duration-150 embossed-button flex items-center justify-center"
          >
            <svg className="w-4 h-4 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
        </div>

        {/* Salir (Close) */}
        <div className="flex items-center pl-2 border-l border-[#2c2e31]">
          <button
            onClick={onClose}
            title="Salir del modo dibujo"
            className="p-2 rounded-xl border border-[#f43f5e]/30 text-rose-500 hover:text-white hover:bg-rose-500/10 active:scale-95 transition-all duration-150 embossed-button flex items-center justify-center"
          >
            <svg className="w-4 h-4 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

      </div>
    </div>
  );
}
