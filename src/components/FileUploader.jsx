import React, { useState, useRef } from 'react';
import Rhino3DVisualLogo from './Rhino3DVisualLogo';

export default function FileUploader({ 
  onFileLoaded, 
  onLoadDemo, 
  isLoading,
  recentFiles = [],
  onLoadRecent,
  onDeleteRecent
}) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [isRecentExpanded, setIsRecentExpanded] = useState(true);
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const onButtonClick = (e) => {
    // Evitar que el clic en el botón active el input de archivo si el clic fue en un elemento secundario
    e.stopPropagation();
    fileInputRef.current.click();
  };

  const processFile = (file) => {
    if (!file.name.endsWith('.3dm')) {
      alert('Por favor, selecciona únicamente archivos con extensión .3dm de Rhinoceros.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      onFileLoaded(event.target.result, file.name);
    };
    reader.onerror = () => {
      alert('Error al leer el archivo. Inténtalo de nuevo.');
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[75vh] px-4 select-none">
      <div className="w-full max-w-md p-[1px] bg-zinc-800 rounded-3xl shadow-2xl embossed-panel">
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center p-8 bg-zinc-900/95 backdrop-blur-xl rounded-[22px] border border-dashed transition-all duration-300 ${
            isDragActive 
              ? 'border-white bg-zinc-800/80 scale-[1.02]' 
              : 'border-zinc-700'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".3dm"
            onChange={handleChange}
            disabled={isLoading}
          />

          {isLoading ? (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="relative w-16 h-16 mb-4">
                <div className="absolute inset-0 rounded-full border-4 border-zinc-800"></div>
                <div className="absolute inset-0 rounded-full border-4 border-t-white animate-spin"></div>
              </div>
              <h3 className="text-xl font-bold text-white mb-1 embossed-text">Cargando Motor 3D</h3>
              <p className="text-sm text-zinc-400 max-w-xs">
                Iniciando compilador WebAssembly y traduciendo geometría CAD en tiempo real...
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center w-full select-none">
              {/* Logotipo faceted R de Rhino3DVisual */}
              <Rhino3DVisualLogo className="w-24 h-24" showText={true} layout="vertical" />

              <p className="text-xs text-zinc-400 mt-2 mb-6 max-w-xs leading-relaxed font-exo">
                Inspecciona modelos 3D y planos de fabricación con precisión CAD.
              </p>

              {/* Botón Subir Archivo local con Relieve */}
              <button
                type="button"
                onClick={onButtonClick}
                className="w-full py-3.5 text-white font-bold rounded-xl active:scale-[0.98] transition-all duration-150 text-sm embossed-button"
              >
                Cargar Archivo .3dm
              </button>

              {/* Menú Desplegable de Archivos Recientes (Siempre Visible) */}
              <div className="w-full mt-4 text-left border-t border-zinc-800/80 pt-4">
                <button
                  type="button"
                  onClick={() => setIsRecentExpanded(!isRecentExpanded)}
                  className="w-full flex items-center justify-between py-2 text-zinc-400 hover:text-white transition-colors focus:outline-none"
                >
                  <div className="flex items-center space-x-2">
                    <svg className="w-4 h-4 text-white embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-xs font-bold font-sans tracking-wide">Archivos Recientes</span>
                    <span className="text-[10px] bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono px-1.5 py-0.5 rounded-full font-bold">
                      {recentFiles ? recentFiles.length : 0}
                    </span>
                  </div>
                  <svg
                    className={`w-4 h-4 text-zinc-500 transition-transform duration-200 ${
                      isRecentExpanded ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isRecentExpanded && (
                  <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar animate-slide-in">
                    {!recentFiles || recentFiles.length === 0 ? (
                      <div className="flex flex-col items-center justify-center p-5 bg-zinc-950/20 border border-zinc-800/50 border-dashed rounded-xl text-center select-none">
                        <svg className="w-5 h-5 text-zinc-600 mb-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <p className="text-[10px] font-bold text-zinc-500 font-sans">
                          No hay archivos recientes
                        </p>
                        <p className="text-[9px] text-zinc-600 font-sans mt-0.5 max-w-[220px] leading-normal">
                          Los modelos que abras localmente se guardarán aquí para accesos rápidos sin conexión.
                        </p>
                      </div>
                    ) : (
                      recentFiles.map((file) => {
                        // Formateadores locales inline
                        const formatFileSize = (bytes) => {
                          if (bytes === 0) return '0 Bytes';
                          const k = 1024;
                          const sizes = ['Bytes', 'KB', 'MB', 'GB'];
                          const i = Math.floor(Math.log(bytes) / Math.log(k));
                          return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
                        };

                        const formatRelativeTime = (timestamp) => {
                          const diff = Date.now() - timestamp;
                          const secs = Math.floor(diff / 1000);
                          if (secs < 60) return 'Ahora';
                          const mins = Math.floor(secs / 60);
                          if (mins < 60) return `${mins} min`;
                          const hours = Math.floor(mins / 65);
                          if (hours < 24) return `${hours} h`;
                          const days = Math.floor(hours / 24);
                          return `${days} d`;
                        };

                        return (
                          <div
                            key={file.name}
                            onClick={() => onLoadRecent(file.name)}
                            className="group flex items-center justify-between p-2.5 bg-zinc-950/40 hover:bg-zinc-900/60 border border-zinc-850 hover:border-zinc-850 rounded-xl cursor-pointer transition-all duration-150"
                          >
                            <div className="flex items-center space-x-2.5 truncate flex-1 mr-2 font-exo">
                              {/* Icono de archivo CAD (Mini Logo Facetado) */}
                              <div className="w-9 h-9 rounded-xl bg-[#121315] flex items-center justify-center border border-[#2c2e31] group-hover:border-[#007BFF] transition-colors shadow-inner">
                                <Rhino3DVisualLogo className="w-6 h-6" showText={false} />
                              </div>
                              <div className="truncate text-left">
                                <h4 className="text-xs font-bold text-zinc-300 truncate group-hover:text-white transition-colors">
                                  {file.name}
                                </h4>
                                <p className="text-[10px] text-zinc-500 font-mono">
                                  {formatFileSize(file.size)} • {formatRelativeTime(file.timestamp)}
                                </p>
                              </div>
                            </div>

                            {/* Botón Borrar de Historial */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation(); // Evitar disparar la carga del archivo
                                onDeleteRecent(file.name);
                              }}
                              className="text-zinc-650 hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-950/20 transition-all opacity-0 group-hover:opacity-100 active:scale-90"
                              title="Eliminar de historial"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center space-x-2 text-[10px] text-zinc-500 border-t border-zinc-800/85 pt-4 w-full justify-center">
                <svg className="w-3.5 h-3.5 text-white embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span>Procesado 100% en local sin servidores</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
