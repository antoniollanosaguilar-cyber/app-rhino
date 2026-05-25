import React, { useState } from 'react';

export default function LayerSidebar({ layers, onToggleLayer, isOpen, setIsOpen }) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLayers = layers.filter(layer => 
    layer.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div 
      className={`fixed top-0 right-0 h-full w-64 bg-[#1b1c1f]/95 backdrop-blur-3xl border-l border-[#2c2e31] shadow-2xl z-40 flex flex-col p-5 space-y-6 transition-transform duration-300 ease-out pointer-events-auto overflow-y-auto custom-scrollbar select-none text-zinc-200 embossed-panel font-exo ${
        isOpen ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      {/* Cabecera del Sidebar de Capas */}
      <div className="flex items-center justify-between border-b border-[#2c2e31] pb-4">
        <div className="flex items-center space-x-2">
          <svg className="w-5 h-5 text-white embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <h3 className="text-xs font-bold text-white uppercase tracking-widest font-exo embossed-text">
            Capas del Modelo
          </h3>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="text-zinc-500 hover:text-white p-1.5 active:scale-90 transition-transform rounded-lg hover:bg-zinc-900/50"
          title="Ocultar Capas"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Buscador de capas */}
      <div className="relative">
        <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
          <svg className="w-4 h-4 text-white embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </span>
        <input
          type="text"
          placeholder="Buscar capa..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-4 py-2 text-xs bg-[#121315]/60 border border-[#2c2e31] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-[#0084ff] focus:ring-1 focus:ring-[#0084ff]/30 transition-all duration-150 font-exo shadow-inner"
        />
      </div>

      {/* Listado de Capas con scroll suave */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
        {filteredLayers.length === 0 ? (
          <div className="text-center py-8 text-xs text-zinc-500">
            No se encontraron capas
          </div>
        ) : (
          filteredLayers.map((layer) => (
            <div 
              key={layer.id || layer.index}
              className="flex items-center justify-between p-3 bg-[#121315]/30 border border-[#2c2e31] hover:border-[#3f4247] rounded-xl transition-all duration-150"
            >
              <div className="flex items-center space-x-3 truncate">
                {/* Indicador de color de la capa */}
                <div 
                  className="w-3.5 h-3.5 rounded-md shadow-xs flex-shrink-0"
                  style={{ backgroundColor: layer.hexColor || '#94a3b8' }}
                />
                <span className="text-xs font-bold text-zinc-300 truncate select-none">
                  {layer.name}
                </span>
              </div>

              {/* Switch toggle de visibilidad en Relieve e Iluminado */}
              <button
                onClick={() => onToggleLayer(layer.index)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border border-transparent transition-all duration-200 ease-in-out focus:outline-none ${
                  layer.visible ? 'bg-[#0084ff] shadow-[0_0_8px_rgba(0,132,255,0.45)]' : 'bg-[#2c2e31] border border-[#3f4247]/50'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full transition duration-200 ease-in-out ${
                    layer.visible ? 'translate-x-4 bg-white' : 'translate-x-0 bg-zinc-500'
                  }`}
                />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
