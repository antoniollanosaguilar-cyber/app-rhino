import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { SceneManager } from '../engine/SceneManager';
import { MeasurementSystem } from '../engine/MeasurementSystem';

export default function ViewerCanvas({ 
  modelData, 
  viewMode, 
  isMeasureActive, 
  onMeasurementChange, 
  measurementData,
  onClearMeasurement,
  onSelectObject,
  selectedObject,
  focusedObject,
  onClearFocusObject,
  // Props para modo Marcado Rojo
  isMarkupActive = false,
  strokeHistory = [],
  setStrokeHistory = () => {},
  activeColor = '#ef4444',
  strokeWidth = 4,
  saveTrigger = 0,
  onSaveComplete = () => {},
  viewerRef,
  // Nuevas props para Vista Explotada y Analizador de Espesores
  explosionValue = 0,
  isThicknessActive = false,
  onThicknessesAnalyzed = () => {},
  isIsolateActive = false
}) {
  const containerRef = useRef(null);
  const sceneManagerRef = useRef(null);
  const measurementSystemRef = useRef(null);
  const pointerStartRef = useRef({ x: 0, y: 0, time: 0 });
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  // Refs y estados locales para el modo Marcado Rojo
  const localMarkupCanvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const currentPointsRef = useRef([]);

  // 1. Inicializar la escena Three.js al montar el componente
  useEffect(() => {
    if (!containerRef.current) return;

    // Crear SceneManager
    const sm = new SceneManager(containerRef.current);
    sceneManagerRef.current = sm;

    setDimensions({
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight
    });

    // Crear MeasurementSystem
    const ms = new MeasurementSystem(sm, (data) => {
      onMeasurementChange(data);
    });
    measurementSystemRef.current = ms;

    // Escuchar el evento de cambio en OrbitControls para reposicionar la etiqueta 2D
    const handleControlsChange = () => {
      if (ms.isActive) {
        ms.updateLabelProjection();
      }
    };
    sm.controls.addEventListener('change', handleControlsChange);
    
    // Guardar referencia al escuchador para poder re-vincularlo al cambiar de cámara
    sm.onControlsChange = handleControlsChange;

    // Limpiar al desmontar
    return () => {
      sm.controls.removeEventListener('change', handleControlsChange);
      sm.destroy();
    };
  }, []);

  // Vincular el API de captura de snapshot al ref recibido del padre
  useEffect(() => {
    if (viewerRef) {
      viewerRef.current = {
        getSnapshot: (mesh) => {
          const sm = sceneManagerRef.current;
          if (sm) {
            return sm.captureMeshSnapshot(mesh);
          }
          return null;
        }
      };
    }
    return () => {
      if (viewerRef) {
        viewerRef.current = null;
      }
    };
  }, [viewerRef]);

  // 2. Gestionar la recarga de OrbitControls si cambia la cámara (Vista)
  useEffect(() => {
    const sm = sceneManagerRef.current;
    if (!sm) return;

    sm.setViewMode(viewMode);

    // Re-vincular escuchador de OrbitControls de la nueva cámara
    if (sm.onControlsChange) {
      sm.controls.addEventListener('change', sm.onControlsChange);
    }
  }, [viewMode]);

  // 3. Gestionar la activación de la regla de medición
  useEffect(() => {
    const ms = measurementSystemRef.current;
    if (!ms) return;

    if (isMeasureActive) {
      ms.activate();
    } else {
      ms.deactivate();
    }
  }, [isMeasureActive]);

  // 4. Escuchar si se limpia la medición desde afuera (toolbar)
  useEffect(() => {
    const ms = measurementSystemRef.current;
    if (ms && (!measurementData.points || measurementData.points.length === 0)) {
      ms.clear();
    }
  }, [measurementData]);

  // 5. Cargar el modelo 3D parseado en la escena
  useEffect(() => {
    const sm = sceneManagerRef.current;
    if (!sm || !modelData) return;

    // Limpiar selección activa al cambiar el modelo
    onSelectObject(null);

    // Cargar mallas y curvas en Three.js
    sm.loadModel(modelData.objects);
  }, [modelData]);

  // 5b. Manejar el enfoque de cámara (Zoom) en la parte seleccionada
  useEffect(() => {
    const sm = sceneManagerRef.current;
    if (sm && focusedObject) {
      sm.zoomToSelection(focusedObject.object);
      onClearFocusObject(); // Resetear el trigger en React
    }
  }, [focusedObject]);

  // 5c. Escuchar si se borra la selección desde el exterior (tarjeta HUD UI)
  useEffect(() => {
    const sm = sceneManagerRef.current;
    if (sm && !selectedObject) {
      sm.clearSelection();
    }
  }, [selectedObject]);

  // 6. Sincronizar visibilidad de capas en tiempo real y soporte de Aislamiento 3D
  useEffect(() => {
    const sm = sceneManagerRef.current;
    if (!sm || !modelData || !modelData.layers) return;

    // Crear mapa de visibilidad (index de capa -> visible o no)
    const visibilityMap = {};
    modelData.layers.forEach(layer => {
      visibilityMap[layer.index] = layer.visible;
    });

    const isolatedMesh = selectedObject ? selectedObject.object : null;

    // Limpieza de cualquier PointsHelper previo para evitar duplicados y restauración de aristas
    sm.modelGroup.traverse((child) => {
      if (child.isMesh) {
        const prevHelper = child.getObjectByName("isolatedPointsHelper");
        if (prevHelper) {
          child.remove(prevHelper);
          if (prevHelper.geometry) prevHelper.geometry.dispose();
          if (prevHelper.material) {
            if (prevHelper.material.map) prevHelper.material.map.dispose();
            prevHelper.material.dispose();
          }
        }

        // Restaurar aristas originales a su estado estándar si fue modificado
        child.children.forEach(subChild => {
          if (subChild.isLineSegments && subChild.userData.originalDepthTest !== undefined) {
            if (subChild.material) {
              subChild.material.depthTest = subChild.userData.originalDepthTest;
              subChild.material.opacity = 0.85;
              subChild.material.color.setHex(0x000000);
            }
            delete subChild.userData.originalDepthTest;
          }
        });
      }
    });

    // Recorrer los objetos de la escena de Three.js y activar/desactivar visibilidad
    sm.modelGroup.traverse((child) => {
      const layerIndex = child.userData?.layerIndex;
      if (layerIndex !== undefined) {
        if (isIsolateActive && isolatedMesh) {
          // Si el aislamiento está activo, es visible la pieza aislada, todos sus descendientes (como aristas y contornos) y sus ancestros (grupos padres)
          const isDescendant = (child === isolatedMesh || isolatedMesh.getObjectById(child.id) !== undefined);
          const isAncestor = (child.getObjectById(isolatedMesh.id) !== undefined);
          child.visible = isDescendant || isAncestor;
        } else {
          // De lo contrario, se rige por la visibilidad de la capa
          child.visible = visibilityMap[layerIndex] !== false;
        }
      }
    });

    // Forzar renderizado inmediato para reflejar el aislamiento en pantalla
    if (sm.renderer && sm.scene && sm.activeCamera) {
      sm.renderer.render(sm.scene, sm.activeCamera);
    }
  }, [modelData?.layers, isIsolateActive, selectedObject]);

  // 7. Escuchar redimensionamiento del contenedor para actualizar coordenadas locales de marcas
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        });
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 8. Capturar el inicio del toque o clic
  const handlePointerDown = (e) => {
    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);

    pointerStartRef.current = {
      x: clientX,
      y: clientY,
      time: performance.now()
    };

    const ms = measurementSystemRef.current;
    if (ms && ms.isActive && containerRef.current) {
      if (e.button !== 0 && e.type !== 'touchstart') return;
      const rect = containerRef.current.getBoundingClientRect();
      if (clientX !== undefined && clientY !== undefined) {
        ms.handlePointerDown(clientX, clientY, rect);
      }
    }
  };

  // 8b. Capturar el fin del toque o clic para determinar si es un tap rápido de selección
  const handlePointerUp = (e) => {
    const ms = measurementSystemRef.current;
    // Si la regla de medición está activa, se desactiva la selección táctil
    if (ms && ms.isActive) return;

    const clientX = e.clientX || (e.changedTouches && e.changedTouches[0].clientX);
    const clientY = e.clientY || (e.changedTouches && e.changedTouches[0].clientY);

    if (clientX === undefined || clientY === undefined) return;

    const start = pointerStartRef.current;
    const elapsed = performance.now() - start.time;
    const distance = Math.hypot(clientX - start.x, clientY - start.y);

    // Tap rápido (menos de 250ms y movimiento menor a 6px) para evitar disparar selección al rotar/panear
    if (elapsed < 250 && distance < 6) {
      triggerSelection(clientX, clientY);
    }
  };

  // 8c. Lanzar raycasting interactivo para seleccionar e iluminar pieza
  const triggerSelection = (clientX, clientY) => {
    const sm = sceneManagerRef.current;
    if (!sm || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(x, y), sm.activeCamera);

    // Intersectar objetos bajo el contenedor del modelo
    const intersects = raycaster.intersectObjects(sm.modelGroup.children, true);

    // Encontrar el primer mesh visible
    const validHit = intersects.find(hit => {
      let obj = hit.object;
      while (obj && obj !== sm.modelGroup) {
        if (!obj.visible) return false;
        obj = obj.parent;
      }
      return hit.object.isMesh && !hit.object.name.includes("outline") && !(hit.object.material && hit.object.material.color && hit.object.material.color.getHex() === 0x000000);
    });

    if (validHit) {
      const selectedMesh = validHit.object;
      sm.selectObject(selectedMesh);

      // Calcular la Bounding Box real de la pieza en mm
      const box = new THREE.Box3().setFromObject(selectedMesh);
      const size = box.getSize(new THREE.Vector3());

      // Identificar la capa de la polisuperficie
      const layerIndex = selectedMesh.userData?.layerIndex;
      const layer = modelData.layers.find(ly => ly.index === layerIndex);

      onSelectObject({
        name: selectedMesh.name || selectedMesh.userData?.name || 'Polisuperficie de Melamina',
        layerName: layer ? layer.name : 'Capa Predeterminada',
        layerColor: layer ? layer.hexColor : '#94a3b8',
        dimensions: {
          width: size.x,
          depth: size.y,
          height: size.z
        },
        object: selectedMesh
      });
    } else {
      // Tocar en el vacío deselecciona la pieza activa
      sm.clearSelection();
      onSelectObject(null);
    }
  };

  // 9. Calcular coordenadas de píxeles absolutos a partir del punto medio 3D proyectado
  const getLabelStyle = () => {
    if (!measurementData || !measurementData.labelPosition) return {};
    
    const { x, y } = measurementData.labelPosition;
    
    // Convertir de NDC [-1, 1] a píxeles de pantalla locales del contenedor
    const left = ((x + 1) * dimensions.width) / 2;
    const top = ((-y + 1) * dimensions.height) / 2;

    return {
      left: `${left}px`,
      top: `${top}px`,
      transform: 'translate(-50%, -50%)',
    };
  };

  // 10. Desactivar controles de órbita 3D en modo dibujo
  useEffect(() => {
    const sm = sceneManagerRef.current;
    if (sm && sm.controls) {
      sm.controls.enabled = !isMarkupActive;
    }
  }, [isMarkupActive]);

  // 11. Rutina de dibujo para el canvas de marcado
  const redrawMarkup = () => {
    const canvas = localMarkupCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    strokeHistory.forEach(stroke => {
      if (!stroke.points || stroke.points.length === 0) return;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      
      if (stroke.points.length === 1) {
        ctx.beginPath();
        ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
        ctx.fillStyle = stroke.color;
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
      }
    });
  };

  // Sincronizar dimensiones y redibujar trazos
  useEffect(() => {
    const canvas = localMarkupCanvasRef.current;
    if (canvas) {
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      redrawMarkup();
    }
  }, [dimensions, isMarkupActive]);

  // Redibujar en caliente si cambia la historia
  useEffect(() => {
    redrawMarkup();
  }, [strokeHistory]);

  // Capturar eventos de dibujo táctil / ratón utilizando PointerEvents nativos
  const handleDrawingStart = (e) => {
    if (e.button !== 0 && e.type !== 'touchstart') return;
    const canvas = localMarkupCanvasRef.current;
    if (!canvas) return;
    
    isDrawingRef.current = true;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    currentPointsRef.current = [{ x, y }];
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.arc(x, y, strokeWidth / 2, 0, Math.PI * 2);
      ctx.fillStyle = activeColor;
      ctx.fill();
    }
  };

  const handleDrawingMove = (e) => {
    if (!isDrawingRef.current) return;
    const canvas = localMarkupCanvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    currentPointsRef.current.push({ x, y });
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      
      const pts = currentPointsRef.current;
      if (pts.length > 1) {
        ctx.beginPath();
        ctx.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
  };

  const handleDrawingEnd = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    
    if (currentPointsRef.current.length > 0) {
      const newStroke = {
        color: activeColor,
        width: strokeWidth,
        points: [...currentPointsRef.current]
      };
      setStrokeHistory([...strokeHistory, newStroke]);
    }
    currentPointsRef.current = [];
  };

  // Fusión y guardado de captura (Three.js WebGL + Canvas 2D)
  const handleSaveCombinedCapture = () => {
    const sm = sceneManagerRef.current;
    const canvas2d = localMarkupCanvasRef.current;
    if (!sm || !canvas2d) return;

    // 1. Forzar renderizado inmediato en el frame
    sm.renderer.render(sm.scene, sm.activeCamera);
    const canvas3d = sm.renderer.domElement;

    // 2. Crear lienzo temporal
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = dimensions.width;
    tempCanvas.height = dimensions.height;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) return;

    // 3. Fusionar fondo 3D
    tempCtx.drawImage(canvas3d, 0, 0, dimensions.width, dimensions.height);

    // 4. Fusionar trazos 2D
    tempCtx.drawImage(canvas2d, 0, 0, dimensions.width, dimensions.height);

    // 5. Descargar PNG
    const dataUrl = tempCanvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `rhinoview_markup_${new Date().toISOString().slice(0, 10)}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Escuchar disparadores externos de guardado
  useEffect(() => {
    if (saveTrigger > 0) {
      handleSaveCombinedCapture();
      onSaveComplete();
    }
  }, [saveTrigger]);

  // Sincronizar factor de explosión (Despiece Explotado)
  useEffect(() => {
    const sm = sceneManagerRef.current;
    if (sm) {
      sm.setExplosionFactor(explosionValue);
    }
  }, [explosionValue]);

  // Sincronizar analizador dinámico de espesores
  useEffect(() => {
    const sm = sceneManagerRef.current;
    if (sm) {
      const list = sm.setThicknessAnalysis(isThicknessActive);
      if (isThicknessActive && onThicknessesAnalyzed && list) {
        onThicknessesAnalyzed(list);
      }
    }
  }, [isThicknessActive]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Contenedor del lienzo de WebGL */}
      <div 
        ref={containerRef} 
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="w-full h-full touch-none animate-fade-in"
      />

      {/* Instrucciones táctiles sutiles para móviles */}
      {isMeasureActive && measurementData.points.length === 0 && (
        <div className="absolute bottom-16 left-1/2 transform -translate-x-1/2 bg-slate-950/80 backdrop-blur-xs px-4 py-2 rounded-full border border-slate-800 text-xs text-slate-400 pointer-events-none text-center shadow-lg animate-bounce select-none">
          Toca un borde o esquina para medir
        </div>
      )}

      {/* Etiqueta 2D HTML Flotante Proyectada (Cota de distancia interactiva) */}
      {isMeasureActive && measurementData.distance !== null && measurementData.labelPosition && (
        <div 
          style={getLabelStyle()}
          className="absolute z-20 px-3 py-1.5 bg-rose-500 text-white font-mono text-xs font-bold rounded-lg shadow-xl shadow-rose-500/20 border border-rose-400 select-none pointer-events-none whitespace-nowrap transition-transform duration-75 select-none"
        >
          {measurementData.distance.toFixed(2)} mm
        </div>
      )}

      {/* Canvas 2D transparente de marcado */}
      {isMarkupActive && (
        <canvas
          ref={localMarkupCanvasRef}
          className="absolute inset-0 z-20 cursor-crosshair touch-none bg-transparent"
          onPointerDown={handleDrawingStart}
          onPointerMove={handleDrawingMove}
          onPointerUp={handleDrawingEnd}
        />
      )}
    </div>
  );
}
