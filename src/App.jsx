import React, { useState, useEffect } from 'react';
import { initRhinoWasm, getRhino } from './engine/RhinoWasmManager';
import { parse3dmFileAsync } from './engine/RhinoGeometryParser';
import FileUploader from './components/FileUploader';
import ViewerCanvas from './components/ViewerCanvas';
import LayerSidebar from './components/LayerSidebar';
import ViewSelector from './components/ViewSelector';
import MeasureToolbar from './components/MeasureToolbar';
import Rhino3DVisualLogo from './components/Rhino3DVisualLogo';
import MarkupToolbar from './components/MarkupToolbar';
import ThicknessLegend from './components/ThicknessLegend';
import { 
  saveRecentFile, 
  getRecentFilesMetadata, 
  getRecentFileData, 
  deleteRecentFile 
} from './engine/HistoryManager';

export default function App() {
  const [isWasmLoading, setIsWasmLoading] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [modelData, setModelData] = useState(null); // { objects, layers }
  const [modelName, setModelName] = useState('');
  
  // Estados de navegación y herramientas
  const [currentView, setCurrentView] = useState('perspective');
  const [isMeasureActive, setIsMeasureActive] = useState(false);
  const [measurementData, setMeasurementData] = useState({ points: [], distance: null, labelPosition: null });
  const [isLayerSidebarOpen, setIsLayerSidebarOpen] = useState(false);
  const [selectedObject, setSelectedObject] = useState(null);
  const [focusedObject, setFocusedObject] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [recentFiles, setRecentFiles] = useState([]);
  
  // Estados para modo Marcado Rojo y PDF
  const [isMarkupActive, setIsMarkupActive] = useState(false);
  const [strokeHistory, setStrokeHistory] = useState([]);
  const [activeMarkupColor, setActiveMarkupColor] = useState('#ef4444');
  const [markupStrokeWidth, setMarkupStrokeWidth] = useState(4);
  const [markupSaveTrigger, setMarkupSaveTrigger] = useState(0);
  
  const viewerCanvasRef = React.useRef(null);
  const headerFileInputRef = React.useRef(null);
  const [isHeaderRecentOpen, setIsHeaderRecentOpen] = useState(false);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  // Estados para Vista Explotada y Analizador de Espesores
  const [explosionValue, setExplosionValue] = useState(0);
  const [isThicknessActive, setIsThicknessActive] = useState(false);
  const [detectedThicknesses, setDetectedThicknesses] = useState([]);
  const [isIsolateActive, setIsIsolateActive] = useState(false);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleHeaderFileChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!file.name.endsWith('.3dm')) {
        alert('Por favor, selecciona únicamente archivos con extensión .3dm de Rhinoceros.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        handleFileLoaded(event.target.result, file.name);
      };
      reader.readAsArrayBuffer(file);
    }
  };

  // Cargar historial de archivos recientes al cambiar el modelo (cargar/cerrar) o al iniciar
  const loadRecentFilesList = () => {
    getRecentFilesMetadata()
      .then(files => setRecentFiles(files))
      .catch(err => console.error('Error cargando historial:', err));
  };

  useEffect(() => {
    loadRecentFilesList();
  }, [modelData]);

  // Helper para selección táctil
  const handleSelectObject = (obj) => {
    setSelectedObject(obj);
    if (!obj) {
      setIsIsolateActive(false); // Apagar aislamiento si deselecciona
    }
  };

  // 1. Inicializar la biblioteca WebAssembly al cargar la aplicación
  useEffect(() => {
    initRhinoWasm()
      .then(() => {
        setIsWasmLoading(false);
      })
      .catch((err) => {
        alert('Error fatal: No se pudo cargar el motor WebAssembly de Rhino. Revisa la consola.');
        setIsWasmLoading(false);
      });
  }, []);

  // 2. Procesar el archivo .3dm una vez convertido a ArrayBuffer de forma asíncrona
  const handleFileLoaded = (arrayBuffer, name) => {
    setIsParsing(true);
    setModelName(name);

    setTimeout(() => {
      parse3dmFileAsync(arrayBuffer)
        .then((parsed) => {
          setModelData(parsed);
          setIsParsing(false);
          // Guardar en el historial local de IndexedDB
          saveRecentFile(name, arrayBuffer.byteLength, arrayBuffer)
            .then(() => loadRecentFilesList());

          // Mantener panel de capas cerrado por defecto
        })
        .catch((error) => {
          console.error('Error al procesar el archivo:', error);
          alert(`Fallo al leer la geometría 3D: ${error.message || error}`);
          setIsParsing(false);
          setModelData(null);
          setModelName('');
        });
    }, 100);
  };

  // 2b. Cargar un archivo desde el historial local (IndexedDB)
  const handleLoadRecentFile = (name) => {
    setIsParsing(true);
    setModelName(name);

    getRecentFileData(name)
      .then((arrayBuffer) => {
        return parse3dmFileAsync(arrayBuffer)
          .then((parsed) => {
            setModelData(parsed);
            setIsParsing(false);
            
            // Actualizar timestamp del archivo en el historial
            saveRecentFile(name, arrayBuffer.byteLength, arrayBuffer)
              .then(() => loadRecentFilesList());

            // Mantener panel de capas cerrado por defecto
          });
      })
      .catch((error) => {
        console.error('Error al cargar archivo reciente:', error);
        alert(`No se pudo cargar el archivo reciente: ${error.message || error}`);
        setIsParsing(false);
        setModelName('');
        loadRecentFilesList();
      });
  };

  // 2c. Eliminar un archivo del historial
  const handleDeleteRecentFile = (name) => {
    deleteRecentFile(name)
      .then(() => loadRecentFilesList())
      .catch(err => console.error(err));
  };

  // Ayudante dinámico y tolerante a fallos para agregar caras en rhino3dm.js (WASM)
  const addFaceToMesh = (mesh, v0, v1, v2, v3) => {
    const faces = mesh.faces();
    const possibleMethods = ['addFace', 'add', 'addQuad', 'addFace2'];
    
    for (const method of possibleMethods) {
      if (typeof faces[method] === 'function') {
        try {
          if (v3 !== undefined) {
            faces[method](v0, v1, v2, v3);
          } else {
            faces[method](v0, v1, v2);
          }
          faces.delete();
          return;
        } catch (e) {
          // Continuar probando otros nombres si ocurre un fallo
        }
      }
    }
    faces.delete();
    throw new Error('No se encontró ningún método válido para añadir caras (addFace, add, addQuad).');
  };

  // 3. Generar dinámicamente un mueble de melamina de 18mm como demostración interactiva
  const handleLoadDemo = () => {
    setIsParsing(true);
    setModelName('Mueble_Cocina_Melamina_18mm.3dm');

    setTimeout(() => {
      try {
        const rhino = getRhino();
        const doc = new rhino.File3dm();

        // 1. Crear capas de diseño con colores corporativos RHINOVIEW
        const layersConfig = [
          { name: '01_Laterales (Charcoal Grey)', color: { r: 44, g: 46, b: 49, a: 255 } },
          { name: '02_Cubiertas (Engineering Silver)', color: { r: 176, g: 183, b: 195, a: 255 } },
          { name: '03_Estante (Rhino Blue)', color: { r: 0, g: 132, b: 255, a: 255 } }
        ];

        layersConfig.forEach((ly, index) => {
          const layer = new rhino.Layer();
          layer.name = ly.name;
          layer.color = ly.color;
          layer.index = index;
          doc.layers().add(layer);
          layer.delete(); // Liberar memoria
        });

        // Helper para modelar paneles rectangulares sólidos (mallas de muelas de melamina)
        const createMelaminePanel = (width, depth, height, x, y, z, layerIndex) => {
          const mesh = new rhino.Mesh();
          const vertices = typeof mesh.vertices === 'function' ? mesh.vertices() : mesh.vertices;
          
          // 8 Vértices del panel
          vertices.add(x, y, z);
          vertices.add(x + width, y, z);
          vertices.add(x + width, y + depth, z);
          vertices.add(x, y + depth, z);
          vertices.add(x, y, z + height);
          vertices.add(x + width, y, z + height);
          vertices.add(x + width, y + depth, z + height);
          vertices.add(x, y + depth, z + height);

          // 6 Caras quad utilizando nuestro ayudante dinámico
          addFaceToMesh(mesh, 0, 1, 2, 3); // Base
          addFaceToMesh(mesh, 4, 7, 6, 5); // Tapa
          addFaceToMesh(mesh, 0, 1, 5, 4); // Frente
          addFaceToMesh(mesh, 1, 2, 6, 5); // Derecha
          addFaceToMesh(mesh, 2, 3, 7, 6); // Atras
          addFaceToMesh(mesh, 3, 0, 4, 7); // Izquierda

          mesh.compact();
          vertices.delete();

          const attrs = new rhino.ObjectAttributes();
          attrs.layerIndex = layerIndex;
          attrs.colorSource = 1; // Color de capa (ColorSource.ColorFromLayer)
          
          doc.objects().add(mesh, attrs);

          mesh.delete();
          attrs.delete();
        };

        // Modelar conjunto de mueble de cocina
        // Dimensiones estándar en milímetros (mm). Placa melamina estándar: 18mm.
        // Dimensiones totales: Ancho 600mm, Fondo 600mm, Alto 800mm.

        // Capa 0: Paneles Laterales (18mm espesor)
        createMelaminePanel(18, 580, 782, 0, 0, 0, 0);   // Panel Lateral Izquierdo
        createMelaminePanel(18, 580, 782, 582, 0, 0, 0); // Panel Lateral Derecho

        // Capa 1: Cubierta Superior e Inferior (18mm espesor)
        createMelaminePanel(564, 580, 18, 18, 0, 0, 1);   // Placa Base Inferior
        createMelaminePanel(600, 600, 18, 0, 0, 782, 1);  // Cubierta Encimera (Superior con alero)

        // Capa 2: Repisa Central e Interior (18mm espesor, con holgura de 15mm al frente)
        createMelaminePanel(564, 560, 18, 18, 15, 382, 2); // Estante Central Removible

        // Serializar el documento a bytes de Rhino 3DM en memoria
        const buffer = doc.toByteArray();
        doc.delete(); // Liberar documento

        // Parsear los bytes de forma asíncrona
        parse3dmFileAsync(buffer.buffer)
          .then((parsed) => {
            setModelData(parsed);
            setIsParsing(false);
            // Mantener panel de capas cerrado por defecto
          })
          .catch((err) => {
            console.error('Error al parsear modelo de demo:', err);
            alert(`Error al renderizar el modelo de demostración: ${err.message || err}`);
            setIsParsing(false);
          });
      } catch (err) {
        console.error('Error generando demo:', err);
        alert(`Error al construir el modelo de demostración: ${err.message}`);
        setIsParsing(false);
      }
    }, 100);
  };

  // 4. Controlador para alternar la visibilidad de una capa
  const handleToggleLayer = (layerIndex) => {
    if (!modelData) return;

    const updatedLayers = modelData.layers.map(layer => {
      if (layer.index === layerIndex) {
        return { ...layer, visible: !layer.visible };
      }
      return layer;
    });

    setModelData({
      ...modelData,
      layers: updatedLayers
    });
  };

  // 5. Limpiar mediciones
  const handleClearMeasurement = () => {
    setMeasurementData({ points: [], distance: null, labelPosition: null });
  };

  // 6. Cerrar el modelo actual y regresar a la pantalla de subida
  const handleCloseModel = () => {
    if (confirm('¿Estás seguro de que quieres cerrar este proyecto? Se perderán las mediciones activas.')) {
      setModelData(null);
      setModelName('');
      setIsMeasureActive(false);
      handleClearMeasurement();
      setIsLayerSidebarOpen(false);
      setIsMarkupActive(false);
      setStrokeHistory([]);
      setIsIsolateActive(false);
    }
  };

  // 7. Generar Ficha Técnica PDF / Reporte de Impresión de la pieza seleccionada
  const handleExportPDF = () => {
    if (!selectedObject || !viewerCanvasRef.current) return;
    
    // Obtener la captura 3D aislada con fondo limpio
    const snapshotUrl = viewerCanvasRef.current.getSnapshot(selectedObject.object);
    if (!snapshotUrl) {
      alert('Error al generar la captura 3D de la pieza.');
      return;
    }

    const meshName = selectedObject.name;
    const layerName = selectedObject.layerName;
    const projectName = modelName || 'Proyecto_Rhino_Despiece';
    const dateStr = new Date().toLocaleString();
    const meshId = selectedObject.object.uuid.slice(0, 8).toUpperCase();
    const dimX = selectedObject.dimensions.width;
    const dimY = selectedObject.dimensions.depth;
    const dimZ = selectedObject.dimensions.height;
    
    // Volumen aproximado en cc/cm³
    const volCc = (dimX * dimY * dimZ) / 1000;
    const volStr = volCc.toLocaleString(undefined, { maximumFractionDigits: 1 });

    // Crear un iframe oculto en el DOM
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0px';
    iframe.style.height = '0px';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);

    // Escribir la plantilla técnica imprimible
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Ficha Técnica - ${meshName}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Exo+2:wght@400;600;800;900&family=JetBrains+Mono:wght@400;700&display=swap');
          body {
            font-family: 'Exo 2', sans-serif;
            margin: 0;
            padding: 30px;
            color: #121315;
            background-color: #ffffff;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #121315;
            padding-bottom: 15px;
            margin-bottom: 30px;
          }
          .logo-container {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .logo-text {
            font-size: 20px;
            font-weight: 900;
            letter-spacing: -0.5px;
            color: #121315;
            text-transform: uppercase;
          }
          .logo-sub {
            font-size: 9px;
            color: #0084ff;
            font-weight: 800;
            letter-spacing: 2px;
            display: block;
            margin-top: -3px;
          }
          .meta-title {
            text-align: right;
          }
          .meta-title h1 {
            font-size: 16px;
            margin: 0 0 5px 0;
            text-transform: uppercase;
            font-weight: 800;
            letter-spacing: 0.5px;
          }
          .meta-title p {
            font-size: 10px;
            color: #71717a;
            margin: 0;
            font-family: 'JetBrains Mono', monospace;
          }
          .content-grid {
            display: grid;
            grid-template-columns: 1.2fr 0.8fr;
            gap: 35px;
          }
          .snapshot-container {
            border: 1px solid #e4e4e7;
            border-radius: 16px;
            padding: 15px;
            background: #fafafa;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 320px;
          }
          .snapshot-container img {
            max-width: 100%;
            max-height: 320px;
            object-fit: contain;
            border-radius: 8px;
          }
          .specs-panel {
            display: flex;
            flex-direction: column;
            gap: 20px;
          }
          .card {
            border: 1px solid #121315;
            border-radius: 12px;
            padding: 18px;
            background: #ffffff;
          }
          .card-title {
            font-size: 9px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 1.5px;
            color: #71717a;
            margin-bottom: 12px;
            border-bottom: 1px solid #f4f4f5;
            padding-bottom: 6px;
          }
          .spec-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 8px 0;
            font-size: 13px;
            border-bottom: 1px dashed #f4f4f5;
          }
          .spec-item:last-child {
            border-bottom: none;
          }
          .spec-label {
            color: #71717a;
            font-weight: 600;
          }
          .spec-value {
            font-weight: 800;
            font-family: 'JetBrains Mono', monospace;
          }
          .dim-badge {
            background: #121315;
            color: #ffffff;
            padding: 4px 8px;
            border-radius: 6px;
            font-size: 11px;
          }
          .footer-stamp {
            margin-top: 40px;
            border-top: 1px solid #e4e4e7;
            padding-top: 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 10px;
            color: #71717a;
          }
          .stamp-box {
            border: 1px dashed #71717a;
            padding: 10px 25px;
            border-radius: 6px;
            text-align: center;
            min-width: 140px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo-container">
            <div>
              <span class="logo-text">Rhino3DVisual</span>
              <span class="logo-sub">Technical Report</span>
            </div>
          </div>
          <div class="meta-title">
            <h1>Ficha Técnica de Despiece</h1>
            <p>ID: ${meshId}</p>
          </div>
        </div>

        <div class="content-grid">
          <div class="snapshot-container">
            <img src="${snapshotUrl}" alt="Snapshot 3D de la pieza" />
          </div>

          <div class="specs-panel">
            <div class="card">
              <div class="card-title">Identificación y Procedencia</div>
              <div class="spec-item">
                <span class="spec-label">Componente</span>
                <span class="spec-value" style="color: #0084ff;">${meshName}</span>
              </div>
              <div class="spec-item">
                <span class="spec-label">Capa Rhino</span>
                <span class="spec-value">${layerName}</span>
              </div>
              <div class="spec-item">
                <span class="spec-label">Proyecto</span>
                <span class="spec-value">${projectName}</span>
              </div>
              <div class="spec-item">
                <span class="spec-label">Fecha Reporte</span>
                <span class="spec-value">${dateStr}</span>
              </div>
            </div>

            <div class="card">
              <div class="card-title">Dimensionamiento Milimétrico</div>
              <div class="spec-item">
                <span class="spec-label">Ancho (X)</span>
                <span class="spec-value dim-badge">${dimX.toFixed(1)} mm</span>
              </div>
              <div class="spec-item">
                <span class="spec-label">Fondo (Y)</span>
                <span class="spec-value dim-badge">${dimY.toFixed(1)} mm</span>
              </div>
              <div class="spec-item">
                <span class="spec-label">Alto (Z)</span>
                <span class="spec-value dim-badge">${dimZ.toFixed(1)} mm</span>
              </div>
              <div class="spec-item">
                <span class="spec-label">Volumen Aproximado</span>
                <span class="spec-value">${volStr} cm³</span>
              </div>
            </div>
          </div>
        </div>

        <div class="footer-stamp">
          <div>
            <p>Generado de forma offline con <strong>Rhino3DVisual engine</strong>.</p>
            <p>© 2026 Rhino3D PWA Tech. Todos los derechos reservados.</p>
          </div>
          <div class="stamp-box">
            <p style="margin: 0 0 5px 0; font-size: 8px; font-weight: 800; text-transform: uppercase; tracking-wider; color: #71717a;">Verificación Terreno</p>
            <div style="height: 25px;"></div>
            <p style="margin: 0; font-size: 9px; font-weight: 600;">Firma Operador</p>
          </div>
        </div>
      </body>
      </html>
    `);
    doc.close();

    // Disparar ventana de impresión del navegador
    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }, 500);
    };
  };

  return (
    <div className="w-full h-full bg-[#121315] text-[#d1d6e0] font-exo flex flex-col overflow-hidden relative select-none">
      
      {/* 1. Header Superior Bar (Solo visible si hay un modelo cargado) */}
      {modelData && (
        <header className="h-16 border-b border-[#2c2e31] bg-[#121315]/85 backdrop-blur-md flex items-center justify-between px-6 z-30 select-none">
          <div className="flex items-center space-x-3">
            <Rhino3DVisualLogo className="w-9 h-9" showText={true} />
          </div>

          {/* Nombre del Archivo y Controles directos de Carga */}
          <div className="flex items-center space-x-3">
            <input 
              type="file" 
              ref={headerFileInputRef} 
              onChange={handleHeaderFileChange} 
              accept=".3dm" 
              className="hidden" 
            />

            <div className="hidden sm:flex flex-col items-end mr-1">
              <span className="text-xs font-bold text-white max-w-[150px] truncate">{modelName}</span>
              <span className="text-[8px] font-mono text-zinc-500 font-bold uppercase tracking-wider mt-0.5">Unidad: mm</span>
            </div>

            {/* Botón Abrir Nuevo en Caliente */}
            <button
              onClick={() => headerFileInputRef.current.click()}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#d1d6e0] border border-[#3f4247] hover:text-white bg-[#2c2e31] embossed-button active:scale-95 transition-all duration-150 font-exo"
              title="Abrir Nuevo Modelo 3D"
            >
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
              <span className="hidden xs:inline">Abrir</span>
            </button>

            {/* Menú Desplegable del Historial Recientes */}
            <div className="relative">
              <button
                onClick={() => setIsHeaderRecentOpen(!isHeaderRecentOpen)}
                className={`flex items-center space-x-1 px-3 py-2 rounded-xl text-xs font-bold text-[#d1d6e0] border border-[#3f4247] hover:text-white bg-[#2c2e31] embossed-button active:scale-95 transition-all duration-150 font-exo ${isHeaderRecentOpen ? 'embossed-button-active text-white' : ''}`}
                title="Modelos Recientes"
              >
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="hidden xs:inline">Recientes</span>
                <svg className={`w-3.5 h-3.5 text-zinc-450 transition-transform ${isHeaderRecentOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              
              {isHeaderRecentOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-[#1b1c1f] border border-[#2c2e31] rounded-2xl shadow-2xl p-2.5 z-50 animate-slide-in font-exo">
                  <div className="text-[9px] font-black text-zinc-555 uppercase tracking-widest px-2 py-1 border-b border-[#2c2e31] mb-1 font-exo">
                    Cambiar a Reciente
                  </div>
                  {recentFiles.length === 0 ? (
                    <div className="text-center py-4 text-xs text-zinc-500 font-exo">No hay archivos recientes</div>
                  ) : (
                    <div className="space-y-1 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                      {recentFiles.map(file => (
                        <button
                          key={file.name}
                          onClick={() => {
                            handleLoadRecentFile(file.name);
                            setIsHeaderRecentOpen(false);
                          }}
                          className="w-full text-left flex items-center justify-between p-2 hover:bg-[#2c2e31]/60 border border-transparent hover:border-[#3f4247]/30 rounded-xl transition-all font-exo"
                        >
                          <div className="truncate flex-1 mr-2 text-left">
                            <div className="text-xs font-bold text-zinc-350 truncate hover:text-white leading-normal">{file.name}</div>
                            <div className="text-[9px] text-zinc-550 font-mono mt-0.5">
                              {(file.size / 1024 / 1024).toFixed(2)} MB
                            </div>
                          </div>
                          <div className="text-[9px] bg-[#121315] border border-[#2c2e31] text-[#007BFF] px-2 py-0.5 rounded font-black tracking-wider uppercase font-mono">
                            VER
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Botón Cerrar Proyecto */}
            <button
              onClick={handleCloseModel}
              className="flex items-center justify-center p-2.5 rounded-xl text-zinc-400 hover:text-white border border-[#3f4247] active:scale-95 transition-all duration-150 embossed-button"
              title="Cerrar Proyecto"
            >
              <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </header>
      )}

      {/* 2. Área del Contenido Principal */}
      <main className="flex-1 w-full relative overflow-hidden bg-zinc-950">
        {!modelData ? (
          /* Pantalla de Carga/Subida inicial */
          <FileUploader 
            onFileLoaded={handleFileLoaded} 
            onLoadDemo={handleLoadDemo}
            recentFiles={recentFiles}
            onLoadRecent={handleLoadRecentFile}
            onDeleteRecent={handleDeleteRecentFile}
            isLoading={isWasmLoading || isParsing} 
          />
        ) : (
          /* Escena WebGL Activa con Interfaz superpuesta */
          <div className="w-full h-full relative">
            
            {/* Lienzo Canvas 3D */}
            <ViewerCanvas
              viewerRef={viewerCanvasRef}
              modelData={modelData}
              viewMode={currentView}
              isMeasureActive={isMeasureActive}
              measurementData={measurementData}
              onMeasurementChange={setMeasurementData}
              onClearMeasurement={handleClearMeasurement}
              onSelectObject={handleSelectObject}
              selectedObject={selectedObject}
              focusedObject={focusedObject}
              onClearFocusObject={() => setFocusedObject(null)}
              // Props para modo Marcado Rojo
              isMarkupActive={isMarkupActive}
              strokeHistory={strokeHistory}
              setStrokeHistory={setStrokeHistory}
              activeColor={activeMarkupColor}
              strokeWidth={markupStrokeWidth}
              saveTrigger={markupSaveTrigger}
              onSaveComplete={() => setMarkupSaveTrigger(0)}
              // Nuevas props para Vista Explotada y Analizador
              explosionValue={explosionValue}
              isThicknessActive={isThicknessActive}
              onThicknessesAnalyzed={setDetectedThicknesses}
              isIsolateActive={isIsolateActive}
            />

            {/* Ventana Flotante de Propiedades del Objeto Seleccionado */}
            {selectedObject && (!isSidebarOpen || windowWidth >= 768) && (
              <div 
                className="properties-card bg-[#1b1c1f]/95 backdrop-blur-xl border border-[#2c2e31] rounded-2xl p-4 shadow-2xl text-zinc-200 animate-slide-in font-exo embossed-panel pointer-events-auto transition-all duration-300 ease-out"
                style={{
                  transform: `translateX(calc(-50% + ${
                    (isSidebarOpen ? 128 : 0) - (isLayerSidebarOpen ? 128 : 0)
                  }px))`
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2 truncate">
                    <div 
                      className="w-3.5 h-3.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: selectedObject.layerColor }}
                    />
                    <span className="text-[10px] uppercase font-black tracking-wider text-zinc-500 font-mono">
                      {selectedObject.layerName}
                    </span>
                  </div>
                  <button 
                    onClick={() => setSelectedObject(null)}
                    className="text-zinc-500 hover:text-white active:scale-90 transition-transform p-1"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <h4 className="text-xs font-bold text-white truncate mb-3 embossed-text">
                  {selectedObject.name}
                </h4>

                {/* Dimensiones de la pieza de melamina en mm */}
                <div className="bg-[#121315]/80 rounded-xl p-3 border border-[#2c2e31] mb-4 font-mono w-full shadow-inner">
                  <span className="text-[9px] font-bold text-[#b0b7c3] uppercase tracking-widest block mb-1.5 font-exo">Dimensiones de Despiece (mm)</span>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-[#2c2e31]/60 rounded-lg p-1.5 border border-[#3f4247]/50">
                      <span className="text-[9px] text-zinc-500 block font-exo mb-0.5">Ancho (X)</span>
                      <span className="text-xs font-black text-white embossed-text">{selectedObject.dimensions.width.toFixed(1)}</span>
                    </div>
                    <div className="bg-[#2c2e31]/60 rounded-lg p-1.5 border border-[#3f4247]/50">
                      <span className="text-[9px] text-zinc-500 block font-exo mb-0.5">Fondo (Y)</span>
                      <span className="text-xs font-black text-white embossed-text">{selectedObject.dimensions.depth.toFixed(1)}</span>
                    </div>
                    <div className="bg-[#2c2e31]/60 rounded-lg p-1.5 border border-[#3f4247]/50">
                      <span className="text-[9px] text-zinc-500 block font-exo mb-0.5">Alto (Z)</span>
                      <span className="text-xs font-black text-white embossed-text">{selectedObject.dimensions.height.toFixed(1)}</span>
                    </div>
                  </div>
                </div>

                {/* Acciones de Objeto Seleccionado */}
                <div className="flex justify-between items-center space-x-3 mt-3.5 pt-3.5 border-t border-[#2c2e31]/60">
                  <button
                    onClick={() => setFocusedObject(selectedObject)}
                    className="flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl text-white text-[10px] font-black uppercase tracking-wider transition-all duration-100 embossed-button active:scale-95"
                    title="Enfocar cámara en la pieza"
                  >
                    <svg className="w-4 h-4 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <span>Enfocar</span>
                  </button>

                  <button
                    onClick={handleExportPDF}
                    className="flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl text-white text-[10px] font-black uppercase tracking-wider transition-all duration-100 bg-[#0084ff] border border-[#0084ff]/30 hover:bg-[#0070da] shadow-[0_0_8px_rgba(0,132,255,0.2)] active:scale-95"
                    title="Exportar Ficha Técnica a PDF (Offline)"
                  >
                    <svg className="w-4 h-4 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span>Ficha PDF</span>
                  </button>
                </div>
              </div>
            )}

            {/* Botón Flotante Minimalista para Abrir la Consola Sidebar (Solo visible si está cerrada) */}
            {!isSidebarOpen && (
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="absolute top-4 left-4 z-45 flex items-center justify-center w-12 h-12 rounded-2xl text-white active:scale-95 transition-all duration-150 pointer-events-auto embossed-button"
                title="Abrir Consola de Control"
              >
                <svg className="w-6 h-6 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            )}

            {/* Fondo Oscuro Traslúcido para Móviles cuando la Consola Sidebar está Abierta */}
            {isSidebarOpen && (
              <div 
                className="fixed inset-0 bg-zinc-950/25 backdrop-blur-xs z-35 transition-opacity duration-300 pointer-events-auto md:bg-transparent md:backdrop-blur-none md:pointer-events-none"
                onClick={() => setIsSidebarOpen(false)}
              />
            )}

            {/* Consola Lateral Desplegable (Sidebar Panel) */}
            <div 
              className={`fixed top-0 left-0 h-full w-64 bg-[#1b1c1f]/95 backdrop-blur-3xl border-r border-[#2c2e31] shadow-2xl z-40 flex flex-col p-5 space-y-6 transition-transform duration-300 ease-out pointer-events-auto overflow-y-auto custom-scrollbar select-none text-zinc-200 embossed-panel font-exo ${
                isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
              }`}
            >
              {/* Cabecera del Sidebar */}
              <div className="flex items-center justify-between border-b border-[#2c2e31] pb-4">
                <div className="flex items-center space-x-2">
                  <svg className="w-5 h-5 text-white embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                  </svg>
                  <h3 className="text-xs font-bold text-white uppercase tracking-widest font-exo embossed-text">
                    Consola
                  </h3>
                </div>
                <button
                  onClick={() => setIsSidebarOpen(false)}
                  className="text-zinc-500 hover:text-white p-1.5 active:scale-90 transition-transform rounded-lg hover:bg-zinc-900/50"
                  title="Ocultar Consola"
                >
                  <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              </div>

              {/* Selector de Vistas */}
              <div className="flex flex-col space-y-2">
                <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block mb-1">Cámara y Vistas</span>
                <ViewSelector
                  currentView={currentView}
                  onViewChange={setCurrentView}
                />
              </div>

              {/* Regla de Medición */}
              <div className="flex flex-col space-y-2">
                <span className="text-[10px] font-black text-zinc-555 uppercase tracking-widest block mb-1">Herramientas</span>
                <MeasureToolbar
                  isActive={isMeasureActive}
                  onToggleActive={() => {
                    setIsMeasureActive(!isMeasureActive);
                    if (isMarkupActive) setIsMarkupActive(false); // Apagar dibujo
                  }}
                  measurementData={measurementData}
                  onClear={handleClearMeasurement}
                />
              </div>

              {/* Corrección y Marcado de Obra */}
              <div className="flex flex-col space-y-2 mt-2">
                <span className="text-[10px] font-black text-zinc-555 uppercase tracking-widest block mb-1">Corrección y Croquis</span>
                <div className="flex bg-[#1b1c1f] p-1.5 border border-[#2c2e31] rounded-2xl shadow-2xl space-x-1.5 w-full">
                  <button
                    onClick={() => {
                      setIsMarkupActive(!isMarkupActive);
                      setIsSidebarOpen(false); // Despejar pantalla
                      if (isMeasureActive) setIsMeasureActive(false); // Apagar regla
                    }}
                    className={`flex-1 flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-bold select-none transition-all duration-150 ${
                      isMarkupActive
                        ? 'embossed-button-active text-white font-bold'
                        : 'text-zinc-400 hover:text-white bg-[#2c2e31] border border-[#3f4247]/70 embossed-button'
                    }`}
                    title="Activar pizarra de dibujo sobre el modelo"
                  >
                    <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                    <span>{isMarkupActive ? 'Lápiz Activo' : 'Marcado Rojo'}</span>
                  </button>
                </div>
              </div>

              {/* Despiece e Inspección Técnica */}
              <div className="flex flex-col space-y-3 mt-3 pt-3 border-t border-[#2c2e31]/60">
                <span className="text-[10px] font-black text-zinc-555 uppercase tracking-widest block mb-1">Despiece e Inspección</span>
                
                {/* Despiece Explotado Slider */}
                <div className="bg-[#121315]/80 rounded-xl p-3 border border-[#2c2e31] shadow-inner flex flex-col space-y-1.5 w-full">
                  <div className="flex items-center justify-between text-[9px] font-black text-zinc-400 uppercase tracking-widest font-mono">
                    <span>Vista Explotada</span>
                    <span className="text-white bg-[#2c2e31] px-1.5 py-0.5 rounded border border-[#3f4247]/30">
                      {Math.round(explosionValue * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={explosionValue}
                    onChange={(e) => setExplosionValue(parseFloat(e.target.value))}
                    className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-[#1b1c1f] shadow-inner focus:outline-none"
                    style={{
                      background: `linear-gradient(to right, #0084ff 0%, #0084ff ${explosionValue * 100}%, #1b1c1f ${explosionValue * 100}%, #1b1c1f 100%)`
                    }}
                  />
                </div>

                {/* Botón Aislar Selección */}
                <div className="w-full">
                  <button
                    disabled={!selectedObject}
                    onClick={() => {
                      setIsIsolateActive(!isIsolateActive);
                    }}
                    className={`w-full flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-bold select-none transition-all duration-150 ${
                      !selectedObject
                        ? 'opacity-45 cursor-not-allowed text-zinc-500 bg-[#2c2e31]/30 border border-[#2c2e31]/40'
                        : isIsolateActive
                          ? 'embossed-button-active text-white font-bold'
                          : 'text-zinc-400 hover:text-white bg-[#2c2e31] border border-[#3f4247]/70 embossed-button'
                    }`}
                    title={selectedObject ? "Aislar esta pieza en el visor 3D" : "Selecciona una pieza en el modelo para habilitar el aislamiento"}
                  >
                    <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    <span>{isIsolateActive ? 'Aislamiento Activo' : 'Aislar Pieza'}</span>
                  </button>
                </div>

                {/* Analizador de Espesores Toggle */}
                <div className="w-full">
                  <button
                    onClick={() => {
                      setIsThicknessActive(!isThicknessActive);
                      if (!isThicknessActive) {
                        setIsSidebarOpen(false);
                      }
                    }}
                    className={`w-full flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-bold select-none transition-all duration-150 ${
                      isThicknessActive
                        ? 'embossed-button-active text-white font-bold'
                        : 'text-zinc-400 hover:text-white bg-[#2c2e31] border border-[#3f4247]/70 embossed-button'
                    }`}
                    title="Analizar y colorear piezas por espesor de melamina"
                  >
                    <svg className="w-5 h-5 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-3" />
                    </svg>
                    <span>{isThicknessActive ? 'Espesores Activo' : 'Analizar Espesor'}</span>
                  </button>
                </div>
              </div>

            </div>

            {/* Botón Flotante Minimalista para Abrir las Capas (Solo visible si está cerrada) */}
            {!isLayerSidebarOpen && (
              <button
                onClick={() => setIsLayerSidebarOpen(true)}
                className="absolute top-4 right-4 z-45 flex items-center justify-center w-12 h-12 rounded-2xl text-white active:scale-95 transition-all duration-150 pointer-events-auto embossed-button"
                title="Abrir Capas del Modelo"
              >
                <svg className="w-6 h-6 embossed-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </button>
            )}

            {/* Fondo Oscuro Traslúcido para Móviles cuando el Sidebar de Capas está Abierto */}
            {isLayerSidebarOpen && (
              <div 
                className="fixed inset-0 bg-zinc-950/25 backdrop-blur-xs z-35 transition-opacity duration-300 pointer-events-auto md:bg-transparent md:backdrop-blur-none md:pointer-events-none"
                onClick={() => setIsLayerSidebarOpen(false)}
              />
            )}

            {/* Consola Lateral Derecha (Sidebar de Capas) */}
            <LayerSidebar
              layers={modelData.layers}
              onToggleLayer={handleToggleLayer}
              isOpen={isLayerSidebarOpen}
              setIsOpen={setIsLayerSidebarOpen}
            />

            {/* Barra Flotante de Marcado Rojo */}
            {isMarkupActive && (
              <MarkupToolbar
                activeColor={activeMarkupColor}
                setActiveColor={setActiveMarkupColor}
                strokeWidth={markupStrokeWidth}
                setStrokeWidth={setMarkupStrokeWidth}
                onUndo={() => setStrokeHistory(prev => prev.slice(0, -1))}
                onClear={() => setStrokeHistory([])}
                onSave={() => setMarkupSaveTrigger(prev => prev + 1)}
                onClose={() => setIsMarkupActive(false)}
                canUndo={strokeHistory.length > 0}
              />
            )}

            {/* Leyenda del Analizador de Espesores */}
            {isThicknessActive && (
              <ThicknessLegend
                thicknesses={detectedThicknesses}
                onClose={() => setIsThicknessActive(false)}
              />
            )}
          </div>
        )}
      </main>

      {/* 3. Panel Informativo y de Estado Inferior */}
      <footer className="h-8 border-t border-[#2c2e31] bg-[#121315]/95 flex items-center justify-between px-6 z-30 select-none text-[10px] text-zinc-500 font-bold font-mono font-exo">
        <div className="flex items-center space-x-2">
          <div className="w-1.5 h-1.5 rounded-full bg-[#0084ff] shadow-[0_0_8px_rgba(0,132,255,0.65)] border border-[#0084ff]/30 animate-pulse" />
          <span>Rhino3DVisual Engine (WASM-Ready)</span>
        </div>
        <div>
          {modelData ? `Objetos: ${modelData.objects.length} | Capas: ${modelData.layers.length}` : 'Visor Listo'}
        </div>
      </footer>
    </div>
  );
}
