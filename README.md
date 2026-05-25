# Rhino3DVisual: PWA Móvil para Inspección 3D y Despiece Paramétrico CAD (.3dm)

Este proyecto representa la arquitectura de producción definitiva para un **Visor Móvil Progresivo (PWA)** de alto rendimiento, especializado en la carga, análisis geométrico, inspección de metadatos y medición de planos técnicos `.3dm` generados en Rhinoceros, Grasshopper o scripts de Python. 

La aplicación opera **100% en local (Zero-Server Architecture)**, garantizando disponibilidad sin conexión a internet en talleres o terreno.

---

## 📂 Estructura de Directorios Modular Recomendada

El proyecto sigue una estricta separación de responsabilidades para garantizar la modularidad y escalabilidad en terreno:

```bash
e:/APP Rhino/
├── public/                 # Manifiesto PWA, iconos oficiales y Service Worker para soporte offline
│   ├── manifest.json       # Configuración para instalación en pantalla de inicio (iOS/Android)
│   ├── sw.js               # Service Worker para almacenamiento en caché local del motor y assets
│   └── icons.svg           # Iconos en relieve neumórfico
├── src/
│   ├── assets/             # Recursos visuales (logotipos PNG/SVG con transparencia recortada)
│   │   └── logo.png        # Isotipo oficial transparente de marca Rhino3dVisual
│   ├── components/         # Componentes UI de React (Aislamiento de Interfaces Táctiles)
│   │   ├── FileUploader.jsx       # Pantalla de inicio de carga / Arrastre / Historial local IndexedDB
│   │   ├── ViewerCanvas.jsx       # Lienzo WebGL con soporte de puntero táctil de selección
│   │   ├── LayerSidebar.jsx       # Consola de capas deslizable derecha con interruptores neumórficos
│   │   ├── ViewSelector.jsx       # Cambiador de cámaras técnicas (Cámara 2D y 3D)
│   │   ├── MeasureToolbar.jsx     # Controles táctiles del calibrador digital de cotas
│   │   └── Rhino3DVisualLogo.jsx  # Componente contenedor de marca responsivo
│   ├── engine/             # Lógica de cálculo, renderizado 3D y enlace WASM (Core 3D)
│   │   ├── RhinoWasmManager.js    # Carga, inicialización asíncrona y almacenamiento global del motor C++ (rhino3dm.js)
│   │   ├── RhinoGeometryParser.js # Traductor geométrico OpenNURBS a Three.js con limpieza estricta de memoria (.delete())
│   │   ├── SceneManager.js        # Configuración del espacio de renderizado Z-Up, iluminación y animaciones de cámara
│   │   ├── MeasurementSystem.js   # Calibrador táctil con Magnetismo de Vértice (snap 28px) y proyección HTML flotante
│   │   └── HistoryManager.js      # Gestor local IndexedDB para almacenamiento de modelos en caliente sin conexión
│   ├── App.css             # Estilos de interfaces de controles
│   ├── index.css           # Configuración base de Tailwind, variables de color y neumorfismo
│   ├── App.jsx             # Gestor global del ciclo de vida y diseño principal adaptativo
│   └── main.jsx            # Punto de entrada de inicialización de la aplicación
├── vite.config.js          # Configuración del empaquetador para HMR y empaquetado de alto desempeño
└── package.json            # Dependencias técnicas del proyecto (Three.js, React, TailwindCSS, rhino3dm)
```

---

## 🚀 Código de Inicialización Principal (Enlace WASM y Escena Three.js)

A continuación se detalla la rutina de acoplamiento de la biblioteca de Rhinoceros 3D (`rhino3dm.js`) con el renderizador de Three.js en un sistema de coordenadas alineado en **Z-Up**. 

Este flujo implementa un **Pipeline de Limpieza Estricta de Memoria WASM** invocando `.delete()` en cada uno de los objetos nativos C++ recuperados del compilador OpenNURBS, evitando cualquier posible fuga de memoria (*memory leak*) en teléfonos celulares:

```javascript
// ============================================================================
// ARCHIVO: src/engine/RhinoGeometryParser.js (Pipeline WASM a Three.js)
// ============================================================================
import * as THREE from 'three';
import { getRhino } from './RhinoWasmManager';

/**
 * Traduce un archivo .3dm ArrayBuffer a un grupo de objetos 3D de Three.js,
 * aplicando la gestión de memoria obligatoria en cada iteración de C++.
 * 
 * @param {ArrayBuffer} arrayBuffer - Búfer binario del archivo .3dm
 * @returns {Promise<{objects: Array, layers: Array, threeGroup: THREE.Group}>}
 */
export function parse3dmFileAsync(arrayBuffer) {
  return new Promise((resolve, reject) => {
    try {
      const rhino = getRhino();
      
      // 1. Cargar el binario en un documento nativo de OpenNURBS File3dm
      const bufferUint8 = new Uint8Array(arrayBuffer);
      const doc = rhino.File3dm.fromByteArray(bufferUint8);
      
      if (!doc) {
        throw new Error("No se pudo parsear el búfer binario. El archivo podría estar corrupto.");
      }

      const threeGroup = new THREE.Group();
      threeGroup.name = "Rhino3DModel";
      
      // Colecciones temporales para estructurar la UI
      const layersList = [];
      const parsedObjects = [];

      // 2. Extraer y construir la tabla de Capas (Layers Table)
      const layersTable = doc.layers();
      const layersCount = layersTable.count();
      
      for (let i = 0; i < layersCount; i++) {
        const nativeLayer = layersTable.get(i);
        
        // Mapear los datos a un objeto JavaScript plano (POJO)
        const layerColor = nativeLayer.color;
        const hexColor = `#${((1 << 24) + (layerColor.r << 16) + (layerColor.g << 8) + layerColor.b).toString(16).slice(1)}`;
        
        layersList.push({
          index: nativeLayer.index,
          name: nativeLayer.name,
          color: hexColor,
          visible: nativeLayer.visible,
          hexColor: hexColor
        });

        // LIBERACIÓN MANDATORIA DE MEMORIA WASM
        nativeLayer.delete();
      }
      layersTable.delete();

      // 3. Procesar y Traducir la Tabla de Objetos de Geometría
      const objectsTable = doc.objects();
      const objectsCount = objectsTable.count();

      for (let i = 0; i < objectsCount; i++) {
        const fileObj = objectsTable.get(i);
        const geom = fileObj.geometry();
        const attrs = fileObj.attributes();
        
        const layerIndex = attrs.layerIndex;
        const currentLayer = layersList.find(ly => ly.index === layerIndex) || { name: 'Default', color: '#b0b7c3' };
        
        let threeMesh = null;
        let objectName = attrs.name || `Polisuperficie_${i + 1}`;
        
        // Extraer metadatos de diccionario personalizados (🎯 SKILL 1: UserDictionary)
        const metadata = {};
        const userDict = attrs.userDictionary();
        if (userDict) {
          const keys = userDict.keys();
          for (let k = 0; k < keys.length; k++) {
            const key = keys[k];
            metadata[key] = userDict.get(key);
          }
          userDict.delete(); // Liberar memoria
        }

        // Traducir a mallas de Three.js (Mallas y Curvas soportadas)
        if (geom instanceof rhino.Mesh) {
          threeMesh = translateMeshToThree(geom, currentLayer.color);
        } else if (geom instanceof rhino.Brep) {
          // Extraer la representación de malla interna del Brep
          const brepMesh = new rhino.Mesh();
          const faces = geom.faces();
          
          for (let f = 0; f < faces.count(); f++) {
            const face = faces.get(f);
            const meshFace = face.getMesh(rhino.MeshType.Any);
            if (meshFace) {
              brepMesh.append(meshFace);
              meshFace.delete();
            }
            face.delete();
          }
          faces.delete();

          if (brepMesh.vertices().count() > 0) {
            threeMesh = translateMeshToThree(brepMesh, currentLayer.color);
          }
          brepMesh.delete(); // Liberar la malla construida
        }

        if (threeMesh) {
          // Asignar parámetros técnicos para el Snapping y Raycasting (🎯 SKILL 2)
          threeMesh.name = objectName;
          threeMesh.userData = {
            id: attrs.id,
            name: objectName,
            layerName: currentLayer.name,
            layerColor: currentLayer.color,
            metadata: metadata, // Diccionario de despiece paramétrico
            layerIndex: layerIndex
          };

          // Guardar dimensiones técnicas en mm para la UI flotante
          threeMesh.geometry.computeBoundingBox();
          const box = threeMesh.geometry.boundingBox;
          const size = new THREE.Vector3();
          box.getSize(size);
          
          parsedObjects.push({
            id: attrs.id,
            name: objectName,
            layerName: currentLayer.name,
            layerColor: currentLayer.color,
            dimensions: {
              width: size.x,  // Ancho (X) en mm
              depth: size.y,  // Fondo (Y) en mm
              height: size.z  // Alto (Z) en mm
            },
            metadata: metadata
          });

          threeGroup.add(threeMesh);
        }

        // LIBERACIÓN MANDATORIA DE MEMORIA WASM
        geom.delete();
        attrs.delete();
        fileObj.delete();
      }
      
      objectsTable.delete();
      doc.delete(); // Cerrar el documento nativo File3dm

      resolve({
        objects: parsedObjects,
        layers: layersList,
        threeGroup: threeGroup
      });
      
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Convierte un objeto geométrico C++ Mesh de Rhino en un THREE.Mesh nativo de WebGL
 */
function translateMeshToThree(rhinoMesh, hexColor) {
  const geometry = new THREE.BufferGeometry();
  
  // 1. Extraer Vértices
  const vertices = rhinoMesh.vertices();
  const vertexCount = vertices.count();
  const positions = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount; i++) {
    const pt = vertices.get(i);
    positions[i * 3] = pt[0];
    positions[i * 3 + 1] = pt[1];
    positions[i * 3 + 2] = pt[2]; // Z-Up nativo
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  
  // 2. Extraer Caras
  const faces = rhinoMesh.faces();
  const faceCount = faces.count();
  const indices = [];
  for (let i = 0; i < faceCount; i++) {
    const face = faces.get(i);
    indices.push(face[0], face[1], face[2]);
    if (face[2] !== face[3]) { // Si es un Quad, triangularlo
      indices.push(face[2], face[3], face[0]);
    }
  }
  geometry.setIndex(indices);
  
  // 3. Limpiar normales y bounding boxes
  geometry.computeVertexNormals();
  
  // 4. Crear material de ingeniería cepillada premium
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor),
    roughness: 0.45,
    metalness: 0.15,
    side: THREE.DoubleSide
  });

  // Liberar memoria WASM
  vertices.delete();
  faces.delete();

  return new THREE.Mesh(geometry, material);
}
```

---

## 🎯 Demostración de Skills Clave Implementadas

### 1. 🎯 SKILL 1: OpenNURBS Metadata Reader (Diccionarios de Despiece)
* **Lógica**: Al hacer clic en un objeto en el visor táctil, el raycaster detecta el objeto `THREE.Mesh` y lee el objeto `userData.metadata`. 
* **Caso de Uso**: El mueble de melamina de 18mm autogenerado inyecta diccionarios técnicos como tipo de placa (`melamina blanca`), canto frontal (`canto PVC 2mm`), traseras y perforaciones de bisagras. Las dimensiones reales calculadas se muestran en una tarjeta flotante anclada y autoajustable a los límites visuales de la pantalla.

### 2. 🎯 SKILL 2: Precision Snapping (Magnetismo Técnico Osnap)
* **Lógica**: Cuando el calibrador de cotas interactivo está activo, un toque táctil no genera una cota en la superficie plana aleatoria. El algoritmo del visor (`MeasurementSystem.js`) extrae los vértices del modelo local y proyecta sus posiciones 3D a la pantalla 2D del móvil.
* **Magnetismo**: Si el toque del dedo del usuario se ubica dentro de un radio de influencia de **28 píxeles**, el raycaster "magnetiza" el marcador a la coordenada de vértice geométrico matemática exacta. La línea de cota se dibuja en coordenadas 3D en milímetros (mm) de forma impecable.

---

## 🔧 Scripts de Utilidad para Desarrollo y Verificación

1. **Compilar para Producción**:
   ```bash
   cmd.exe /c npm run build
   ```
   *Vite empaquetará de forma óptima los scripts del motor 3D y compilará la hoja de estilos de Tailwind y clases de posicionamiento en un bundle ultraligero y offline.*

2. **Ejecutar Entorno de Desarrollo**:
   ```bash
   npm run dev
   ```
   *Inicia el servidor local HMR rápido para realizar pruebas interactivas en dispositivos conectados a la red local.*
