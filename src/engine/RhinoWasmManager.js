let rhinoInstance = null;
let initializationPromise = null;

/**
 * Inicializa de forma asíncrona el módulo WebAssembly de rhino3dm.
 * Utiliza inyección dinámica de script para cargar la biblioteca desde un CDN de alta velocidad,
 * previniendo problemas de compilación del empaquetador (Vite/Rollup) con código binario WASM.
 */
export const initRhinoWasm = () => {
  if (initializationPromise) return initializationPromise;

  initializationPromise = new Promise((resolve, reject) => {
    const startWasm = () => {
      if (typeof window.rhino3dm === 'undefined') {
        reject(new Error('El script de rhino3dm se cargó pero no definió window.rhino3dm.'));
        return;
      }
      
      window.rhino3dm({
        locateFile: (path) => {
          // Redirige la carga del .wasm correspondiente al CDN de jsdelivr
          return `https://cdn.jsdelivr.net/npm/rhino3dm@8.4.0/${path}`;
        }
      })
        .then((rhino) => {
          console.log('✅ Rhino3dm WebAssembly inicializado con éxito');
          rhinoInstance = rhino;
          resolve(rhino);
        })
        .catch((error) => {
          console.error('❌ Error al inicializar Rhino3dm WASM:', error);
          reject(error);
        });
    };

    // Si ya existe la definición global, inicializar directamente
    if (window.rhino3dm) {
      startWasm();
      return;
    }

    // Inyectar el tag script en el DOM
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/rhino3dm@8.4.0/rhino3dm.js';
    script.async = true;
    
    script.onload = () => {
      startWasm();
    };
    
    script.onerror = (error) => {
      console.error('❌ Error al descargar rhino3dm.js desde el CDN:', error);
      reject(new Error('No se pudo descargar la biblioteca rhino3dm.js desde el CDN. Verifique su conexión de red.'));
    };

    document.head.appendChild(script);
  });

  return initializationPromise;
};

/**
 * Retorna la instancia de Rhino ya cargada.
 * Lanza un error si no ha sido cargada previamente.
 */
export const getRhino = () => {
  if (!rhinoInstance) {
    throw new Error('El motor rhino3dm WASM no está inicializado. Ejecuta initRhinoWasm() primero.');
  }
  return rhinoInstance;
};
