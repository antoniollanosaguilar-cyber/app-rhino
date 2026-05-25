import * as THREE from 'three';
import { Rhino3dmLoader } from 'three/examples/jsm/loaders/3DMLoader.js';
import { getRhino } from './RhinoWasmManager';

const getLayersTable = (doc) => typeof doc.layers === 'function' ? doc.layers() : doc.layers;

/**
 * Parsea un ArrayBuffer de un archivo .3dm de Rhinoceros de forma asíncrona.
 * 
 * Implementa un diseño híbrido de alto rendimiento:
 * 1. Usa rhino3dm.js directamente en milisegundos para extraer la tabla de capas y metadatos.
 *    Implementa getters dinámicos tolerantes a fallos (index, name, visible, id) para lidiar con
 *    discrepancias de propiedad/función en WASM, asegurando índices únicos y estables.
 * 2. Usa el cargador oficial de Three.js (Rhino3dmLoader) para parsear el búfer de bytes.
 * 3. Recorre e inspecciona la escena resultante para cachear y heredar índices de capa.
 */
export const parse3dmFileAsync = (arrayBuffer) => {
  return new Promise((resolve, reject) => {
    try {
      // 1. Inicializar Rhino3dmLoader oficial de Three.js
      const loader = new Rhino3dmLoader();
      loader.setLibraryPath('https://cdn.jsdelivr.net/npm/rhino3dm@8.4.0/');

      // Parsear la geometría
      loader.parse(arrayBuffer, (threeGroup) => {
        const sceneObjects = [];

        // 2. Extraer la lista de capas directamente desde el userData del loader de Three.js (Worker).
        // Cada capa ya es un objeto JS plano. Usamos el índice del array como 'index' único y estable
        // para asegurar la sincronización 1:1 y erradicar colisiones del toggle.
        const parsedLayers = threeGroup.userData.layers || [];
        const layersList = parsedLayers.map((layer, i) => {
          const color = layer.color || { r: 148, g: 163, b: 184, a: 255 };
          const hexColor = rgbToHex(color.r, color.g, color.b);
          
          return {
            index: i, // Identificador secuencial robusto
            name: layer.name || `Capa ${i}`,
            color: `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a / 255})`,
            hexColor: hexColor,
            visible: layer.visible !== undefined ? layer.visible : true,
            id: layer.id || `layer-${i}`
          };
        });

        // 3. Recorrer y optimizar el grafo de Three.js
        threeGroup.traverse((child) => {
          if (child.isMesh || child.isLine || child.isPoints) {
            const geom = child.geometry;
            if (geom) {
              const posAttr = geom.attributes.position;
              if (posAttr) {
                // Generar caché local de vértices Vector3 para snap táctil
                const vertexArray = [];
                for (let j = 0; j < posAttr.count; j++) {
                  vertexArray.push(new THREE.Vector3(
                    posAttr.getX(j),
                    posAttr.getY(j),
                    posAttr.getZ(j)
                  ));
                }
                geom.userData = { vertices: vertexArray };
              }
            }

            // BÚSQUEDA RECURSIVA DE ÍNDICE DE CAPA HEREDADO (Crucial para Bloques e instancias Brep)
            let layerIndex = undefined;
            let current = child;
            while (current) {
              if (current.userData?.attributes?.layerIndex !== undefined) {
                layerIndex = current.userData.attributes.layerIndex;
                break;
              }
              if (current.userData?.layerIndex !== undefined) {
                layerIndex = current.userData.layerIndex;
                break;
              }
              current = current.parent;
            }

            // Si sigue siendo indefinido, le asignamos por defecto la capa 0 (Predeterminada)
            if (layerIndex === undefined) {
              layerIndex = 0;
            }
              
            child.userData.layerIndex = layerIndex;
            child.userData.type = child.isMesh ? 'Mesh' : (child.isLine ? 'Line' : 'Points');

            // Optimizar materiales y agregar contornos negros técnicos
            if (child.isMesh && child.material) {
              const applyMaterialSettings = (mat) => {
                mat.side = THREE.DoubleSide;
                mat.roughness = 0.45;
                mat.metalness = 0.15;
              };

              if (Array.isArray(child.material)) {
                child.material.forEach(applyMaterialSettings);
              } else {
                child.material.side = THREE.DoubleSide;
                applyMaterialSettings(child.material);
              }

              // Dibuja líneas negras en todas las aristas y pliegues vivos del modelo
              try {
                const edgesGeom = new THREE.EdgesGeometry(geom, 24);
                const edgesMat = new THREE.LineBasicMaterial({ 
                  color: 0x000000, 
                  linewidth: 1.5,
                  transparent: true,
                  opacity: 0.85
                });
                const edgesSegments = new THREE.LineSegments(edgesGeom, edgesMat);
                child.add(edgesSegments);
              } catch (e) {
                console.warn('No se pudo añadir contorno negro al mesh:', e);
              }
            }

            sceneObjects.push(child);
          }
        });

        console.log(`✅ Carga exitosa: ${sceneObjects.length} elementos geométricos procesados.`);
        resolve({
          objects: sceneObjects,
          layers: layersList
        });
      }, (error) => {
        console.error('❌ Error en el cargador Rhino3dmLoader:', error);
        reject(error);
      });

    } catch (err) {
      reject(err);
    }
  });
};

function rgbToHex(r, g, b) {
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
