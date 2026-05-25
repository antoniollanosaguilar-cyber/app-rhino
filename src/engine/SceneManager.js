import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Establecemos Z-Up por defecto globalmente para coincidir de forma natural con el espacio de coordenadas de Rhino
THREE.Object3D.DEFAULT_UP.set(0, 0, 1);

export class SceneManager {
  constructor(canvasContainer) {
    this.container = canvasContainer;
    this.width = this.container.clientWidth;
    this.height = this.container.clientHeight;

    // 1. Escena
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#121315'); // Fondo gris carbón oscuro oficial de Rhinoview

    // 2. Grupo contenedor para el modelo cargado
    this.modelGroup = new THREE.Group();
    this.scene.add(this.modelGroup);

    // 3. Inicializar Luces
    this.initLights();

    // 4. Inicializar Cámaras (Perspectiva + Ortográficas)
    this.initCameras();

    // 5. Inicializar Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Optimizado para pantallas Retina móviles
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    // Adjuntar canvas
    this.container.appendChild(this.renderer.domElement);

    // 6. Inicializar Controles Táctiles
    this.initControls();

    // 7. Grid y ejes de apoyo minimalistas
    this.initHelpers();

    // 8. Loop de animación y eventos
    this.animate = this.animate.bind(this);
    this.onWindowResize = this.onWindowResize.bind(this);
    window.addEventListener('resize', this.onWindowResize);

    // Iniciar loop
    this.animate();
  }

  initLights() {
    // Luz ambiental global equilibrada
    const ambientLight = new THREE.AmbientLight('#ffffff', 0.55);
    this.scene.add(ambientLight);

    // Luz hemisférica para imitar la iluminación cenital natural (Charcoal Panel de marca)
    const hemiLight = new THREE.HemisphereLight('#ffffff', '#1b1c1f', 0.65);
    this.scene.add(hemiLight);

    // Luz direccional principal (simula el sol/iluminación de taller)
    this.dirLight = new THREE.DirectionalLight('#ffffff', 0.7);
    this.dirLight.position.set(200, -200, 400); // Elevado a lo largo del eje Z-Up
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.scene.add(this.dirLight);

    // Luz secundaria para rellenar (gris sutil en lugar de cian azulado)
    const fillLight = new THREE.DirectionalLight('#71717a', 0.35); // Tonalidad gris neutra
    fillLight.position.set(-200, 200, 100);
    this.scene.add(fillLight);
  }

  initCameras() {
    const aspect = this.width / this.height;

    // Cámara Perspectiva
    this.perspCamera = new THREE.PerspectiveCamera(45, aspect, 0.1, 10000);
    this.perspCamera.position.set(150, -150, 150);
    this.perspCamera.up.set(0, 0, 1); // Z-Up

    // Cámaras Ortográficas para Vistas 2D (Top, Front, Right)
    // El tamaño del frustum se adaptará dinámicamente al tamaño del modelo una vez cargado
    const d = 100;
    this.orthoCameras = {
      top: new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 0.1, 10000),
      front: new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 0.1, 10000),
      right: new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 0.1, 10000)
    };

    // Configurar posiciones y orientaciones con Z-Up
    this.orthoCameras.top.position.set(0, 0, 500);
    this.orthoCameras.top.up.set(0, 1, 0); // Mirando hacia abajo Z, el eje Y apunta hacia "arriba" en la pantalla
    
    this.orthoCameras.front.position.set(0, -500, 0);
    this.orthoCameras.front.up.set(0, 0, 1); // Mirando hacia adelante Y, el eje Z apunta hacia "arriba"

    this.orthoCameras.right.position.set(500, 0, 0);
    this.orthoCameras.right.up.set(0, 0, 1); // Mirando hacia la izquierda X, el eje Z apunta hacia "arriba"

    // Establecer la cámara activa por defecto
    this.activeCamera = this.perspCamera;
    this.currentViewMode = 'perspective'; // 'perspective' | 'top' | 'front' | 'right'
  }

  initControls() {
    this.controls = new OrbitControls(this.activeCamera, this.renderer.domElement);
    
    // CONFIGURACIÓN TÁCTIL EXCLUSIVA PARA MÓVILES
    this.controls.enableDamping = true; // Inercia suave muy agradable al tacto
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true; // Permite panear libremente en 2D con dos dedos
    
    // Mapear gestos táctiles (un dedo rotar, dos dedos desplazar y zoom)
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };

    this.controls.maxPolarAngle = Math.PI / 2 + 0.1; // Evita atravesar el suelo artificial en perspectiva
    this.controls.minDistance = 2;
    this.controls.maxDistance = 5000;
  }

  initHelpers() {
    // Reemplazamos el GridHelper estándar de Y-Up por uno personalizado en el plano XY (Z=0) con colores de marca (Silver y Charcoal Grey)
    this.gridHelper = new THREE.GridHelper(1000, 100, '#5a606b', '#222428');
    this.gridHelper.rotation.x = Math.PI / 2; // Rotar para alinearlo con el plano XY de Rhino
    this.gridHelper.position.z = -0.1; // Desplazar ligeramente hacia abajo para evitar z-fighting con geometría en Z=0
    this.scene.add(this.gridHelper);

    // Ejes minimalistas en la esquina (X=Rojo, Y=Verde, Z=Azul)
    this.axesHelper = new THREE.AxesHelper(50);
    this.scene.add(this.axesHelper);
  }

  /**
   * Cambia la cámara y vista activa
   * @param {string} viewName - 'perspective' | 'top' | 'front' | 'right'
   */
  setViewMode(viewName) {
    if (viewName === this.currentViewMode) return;
    this.currentViewMode = viewName;

    // Desvincular controles temporalmente
    this.controls.dispose();

    const previousTarget = this.controls.target.clone(); // Guardamos el punto de pivote actual
    const aspect = this.width / this.height;

    // Calcular centro del modelo para las cámaras ortográficas
    const box = new THREE.Box3().setFromObject(this.modelGroup);
    const modelCenter = box.getCenter(new THREE.Vector3());

    // Determinar la cámara destino y su posición orientada
    if (viewName === 'perspective') {
      this.activeCamera = this.perspCamera;
    } else {
      this.activeCamera = this.orthoCameras[viewName];
      this.fitOrthoFrustum(this.activeCamera);
    }

    // Reactivar controles con la nueva cámara
    this.controls = new OrbitControls(this.activeCamera, this.renderer.domElement);
    
    // Asignar el target correcto para evitar distorsiones o rotaciones (skew/twist)
    if (viewName === 'perspective') {
      this.controls.target.copy(previousTarget);
    } else {
      this.controls.target.copy(modelCenter);
    }
    
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };

    // Restricciones específicas de vistas ortográficas (no rotar)
    if (viewName !== 'perspective') {
      this.controls.enableRotate = false; // Bloquear rotación en vistas 2D
    } else {
      this.controls.enableRotate = true;
    }

    this.controls.update();
  }

  /**
   * Ajusta los límites de la cámara ortográfica para que encuadre el tamaño del modelo
   */
  fitOrthoFrustum(orthoCam) {
    // Calcular límites basados en el grupo del modelo o tamaño por defecto
    const box = new THREE.Box3().setFromObject(this.modelGroup);
    let size = box.getSize(new THREE.Vector3());
    let maxDim = Math.max(size.x, size.y, size.z);
    
    if (maxDim === 0) maxDim = 200; // Fallback si no hay modelo

    const aspect = this.width / this.height;
    const frustumSize = maxDim * 1.2; // 20% de margen

    orthoCam.left = -frustumSize * aspect / 2;
    orthoCam.right = frustumSize * aspect / 2;
    orthoCam.top = frustumSize / 2;
    orthoCam.bottom = -frustumSize / 2;
    
    // Reposicionar cámara respecto al centro
    const center = box.getCenter(new THREE.Vector3());
    const dist = maxDim * 1.5;

    if (orthoCam === this.orthoCameras.top) {
      orthoCam.position.set(center.x, center.y, center.z + dist);
      orthoCam.up.set(0, 1, 0); // Garantizar orientación vertical perfecta (Eje Y apunta hacia arriba)
    } else if (orthoCam === this.orthoCameras.front) {
      orthoCam.position.set(center.x, center.y - dist, center.z);
      orthoCam.up.set(0, 0, 1); // Eje Z apunta hacia arriba
    } else if (orthoCam === this.orthoCameras.right) {
      orthoCam.position.set(center.x + dist, center.y, center.z);
      orthoCam.up.set(0, 0, 1); // Eje Z apunta hacia arriba
    }

    orthoCam.updateProjectionMatrix();
  }

  /**
   * Carga los objetos tridimensionales parseados en la escena
   * y re-encuadra automáticamente la cámara principal.
   */
  loadModel(objects) {
    // Limpiar modelo anterior si existe
    this.clearModel();

    // Añadir nuevos objetos al grupo del modelo
    objects.forEach(obj => {
      this.modelGroup.add(obj);
    });

    // Calcular el Bounding Box global del modelo
    const box = new THREE.Box3().setFromObject(this.modelGroup);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    // Guardar centro y dimensión original global para la vista explotada
    this.originalGlobalCenter = center.clone();
    this.modelSize = Math.max(size.x, size.y, size.z);

    // Actualizar la posición de la luz direccional para iluminar de forma equilibrada el modelo
    const maxDim = Math.max(size.x, size.y, size.z);
    this.dirLight.position.set(center.x + maxDim, center.y - maxDim, center.z + maxDim * 1.5);
    
    // Enfocar controles al centro del modelo
    this.controls.target.copy(center);

    // Ajustar Cámara Perspectiva
    const fov = this.perspCamera.fov * (Math.PI / 180);
    let cameraZ = Math.abs(maxDim / 2 / Math.tan(fov / 2));
    cameraZ *= 1.3; // Margen adicional

    this.perspCamera.position.set(
      center.x + maxDim * 1.1,
      center.y - maxDim * 1.1,
      center.z + maxDim * 0.9
    );
    this.perspCamera.lookAt(center);

    // Actualizar límites de cámaras ortográficas
    Object.values(this.orthoCameras).forEach(cam => {
      this.fitOrthoFrustum(cam);
    });

    this.controls.update();
  }

  /**
   * Limpia toda la geometría del modelo de la escena y libera su memoria GPU
   */
  clearModel() {
    const disposeHierarchy = (obj) => {
      // Si es un ayudante de puntos aislados, no debemos liberar su geometría compartida con el Mesh principal
      if (obj.name === "isolatedPointsHelper") {
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach(mat => {
              if (mat.map) mat.map.dispose();
              mat.dispose();
            });
          } else {
            if (obj.material.map) obj.material.map.dispose();
            obj.material.dispose();
          }
        }
        return;
      }

      if (obj.geometry) obj.geometry.dispose();
      
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach(mat => mat.dispose());
        } else {
          obj.material.dispose();
        }
      }
      
      if (obj.children) {
        obj.children.forEach(child => disposeHierarchy(child));
      }
    };

    // Recorrer y liberar recursos GPU del grupo
    this.modelGroup.children.forEach(child => {
      disposeHierarchy(child);
    });

    // Vaciar el grupo
    this.modelGroup.clear();
    
    // Limpiar selección activa
    this.selectedObject = null;

    // Resetear datos de explosión y análisis de espesores
    this.originalGlobalCenter = null;
    this.modelSize = 0;
    this.isThicknessAnalysisActive = false;
  }

  onWindowResize() {
    this.width = this.container.clientWidth;
    this.height = this.container.clientHeight;
    const aspect = this.width / this.height;

    // Actualizar Cámara Perspectiva
    this.perspCamera.aspect = aspect;
    this.perspCamera.updateProjectionMatrix();

    // Actualizar Cámaras Ortográficas
    Object.values(this.orthoCameras).forEach(cam => {
      this.fitOrthoFrustum(cam);
    });

    // Actualizar Renderer
    this.renderer.setSize(this.width, this.height);
  }

  animate() {
    requestAnimationFrame(this.animate);
    
    // Actualizar inercia de controles
    this.controls.update();
    
    // Renderizar escena activa
    this.renderer.render(this.scene, this.activeCamera);
  }

  /**
   * Destruye la escena, elimina escuchadores y libera memoria al desmontar el componente React
   */
  destroy() {
    window.removeEventListener('resize', this.onWindowResize);
    this.clearModel();
    
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }
  }

  /**
   * Resalta visualmente un objeto aplicando un material emisivo cian
   */
  selectObject(object) {
    this.clearSelection();

    if (!object) return;
    this.selectedObject = object;

    // Resaltado de color emisivo
    if (object.material) {
      object.userData.originalMaterial = object.material;

      if (Array.isArray(object.material)) {
        object.material = object.material.map(mat => {
          const selMat = mat.clone();
          selMat.emissive = new THREE.Color(0x0084ff); // Brillo Rhino Blue de Marca
          selMat.emissiveIntensity = 0.35;
          return selMat;
        });
      } else {
        const selMat = object.material.clone();
        selMat.emissive = new THREE.Color(0x0084ff); // Brillo Rhino Blue de Marca
        selMat.emissiveIntensity = 0.35;
        object.material = selMat;
      }
    }
  }

  /**
   * Restaura el material original del objeto anteriormente seleccionado
   */
  clearSelection() {
    if (this.selectedObject) {
      if (this.selectedObject.userData && this.selectedObject.userData.originalMaterial) {
        // Liberar mallas clonadas de selección
        if (Array.isArray(this.selectedObject.material)) {
          this.selectedObject.material.forEach(mat => mat.dispose());
        } else {
          this.selectedObject.material.dispose();
        }

        // Restaurar original
        this.selectedObject.material = this.selectedObject.userData.originalMaterial;
        delete this.selectedObject.userData.originalMaterial;
      }
      this.selectedObject = null;
    }
  }

  /**
   * Realiza una transición de cámara fluida y premium para enfocar (zoom) a un objeto
   */
  zoomToSelection(object) {
    if (!object) return;

    // Calcular límites y centro
    const box = new THREE.Box3().setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);

    const targetTarget = center.clone();
    
    // Determinar dirección de cámara para re-posicionar manteniendo el ángulo
    const cameraDirection = new THREE.Vector3()
      .subVectors(this.activeCamera.position, this.controls.target)
      .normalize();

    if (cameraDirection.lengthSq() === 0) {
      cameraDirection.set(1, -1, 1).normalize();
    }

    const targetCameraPosition = center.clone().addScaledVector(cameraDirection, maxDim * 1.6);

    const duration = 500; // ms
    const startTime = performance.now();
    const startCameraPosition = this.activeCamera.position.clone();
    const startControlsTarget = this.controls.target.clone();

    // Animación suave para vistas ortográficas
    if (this.currentViewMode !== 'perspective') {
      const aspect = this.width / this.height;
      const frustumSize = maxDim * 1.3;

      const startLeft = this.activeCamera.left;
      const startRight = this.activeCamera.right;
      const startTop = this.activeCamera.top;
      const startBottom = this.activeCamera.bottom;

      const targetLeft = -frustumSize * aspect / 2;
      const targetRight = frustumSize * aspect / 2;
      const targetTop = frustumSize / 2;
      const targetBottom = -frustumSize / 2;

      const animateOrtho = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing cúbico in-out
        const ease = progress < 0.5 
          ? 4 * progress * progress * progress 
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;

        this.activeCamera.position.lerpVectors(startCameraPosition, targetCameraPosition, ease);
        this.controls.target.lerpVectors(startControlsTarget, targetTarget, ease);

        this.activeCamera.left = THREE.MathUtils.lerp(startLeft, targetLeft, ease);
        this.activeCamera.right = THREE.MathUtils.lerp(startRight, targetRight, ease);
        this.activeCamera.top = THREE.MathUtils.lerp(startTop, targetTop, ease);
        this.activeCamera.bottom = THREE.MathUtils.lerp(startBottom, targetBottom, ease);
        this.activeCamera.updateProjectionMatrix();

        this.controls.update();

        if (progress < 1) {
          requestAnimationFrame(animateOrtho);
        } else {
          this.activeCamera.position.copy(targetCameraPosition);
          this.controls.target.copy(targetTarget);
          this.activeCamera.left = targetLeft;
          this.activeCamera.right = targetRight;
          this.activeCamera.top = targetTop;
          this.activeCamera.bottom = targetBottom;
          this.activeCamera.updateProjectionMatrix();
          this.controls.update();
        }
      };

      requestAnimationFrame(animateOrtho);
      return;
    }

    // Animación suave para vista perspectiva
    const animatePersp = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Easing cúbico in-out
      const ease = progress < 0.5 
        ? 4 * progress * progress * progress 
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      this.activeCamera.position.lerpVectors(startCameraPosition, targetCameraPosition, ease);
      this.controls.target.lerpVectors(startControlsTarget, targetTarget, ease);

      this.controls.update();

      if (progress < 1) {
        requestAnimationFrame(animatePersp);
      } else {
        this.activeCamera.position.copy(targetCameraPosition);
        this.controls.target.copy(targetTarget);
        this.controls.update();
      }
    };

    requestAnimationFrame(animatePersp);
  }

  /**
   * Captura un snapshot 3D aislado del mesh seleccionado con fondo limpio
   * @param {THREE.Mesh} mesh - El mesh seleccionado
   * @returns {string} - Data URL en base64 (image/png)
   */
  captureMeshSnapshot(mesh) {
    if (!mesh) return null;

    // 1. Guardar estado de selección y restaurar material original temporalmente para la captura
    const hasOriginalMaterial = mesh.userData && mesh.userData.originalMaterial;
    const tempSelectionMaterial = mesh.material;
    if (hasOriginalMaterial) {
      mesh.material = mesh.userData.originalMaterial;
    }

    // 2. Guardar visibilidades originales del modelo
    const originalVisibilities = [];
    this.modelGroup.children.forEach(child => {
      originalVisibilities.push({ child, visible: child.visible });
      // El objeto seleccionado o sus padres deben ser visibles
      child.visible = (child === mesh || child.getObjectById(mesh.id) !== undefined);
    });

    // 3. Guardar y ocultar helpers
    const originalGridVisible = this.gridHelper ? this.gridHelper.visible : false;
    const originalAxesVisible = this.axesHelper ? this.axesHelper.visible : false;
    if (this.gridHelper) this.gridHelper.visible = false;
    if (this.axesHelper) this.axesHelper.visible = false;

    // 4. Guardar posición e inclinación de la cámara y controles activos
    const originalCamPos = this.activeCamera.position.clone();
    const originalCamUp = this.activeCamera.up.clone();
    const originalTarget = this.controls.target.clone();

    // 5. Encuadrar la cámara temporalmente en el objeto seleccionado
    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);

    // Ajustar controles y posición de cámara para un encuadre diagonal limpio 3/4
    this.controls.target.copy(center);
    
    // Si la cámara activa es ortográfica, temporalmente ajustamos su frustum para este mesh
    const isOrtho = this.activeCamera.isOrthographicCamera;
    let originalOrthoParams = null;
    if (isOrtho) {
      originalOrthoParams = {
        left: this.activeCamera.left,
        right: this.activeCamera.right,
        top: this.activeCamera.top,
        bottom: this.activeCamera.bottom
      };
      const aspect = this.width / this.height;
      const frustumSize = maxDim * 1.3;
      this.activeCamera.left = -frustumSize * aspect / 2;
      this.activeCamera.right = frustumSize * aspect / 2;
      this.activeCamera.top = frustumSize / 2;
      this.activeCamera.bottom = -frustumSize / 2;
      
      const dist = maxDim * 1.5;
      this.activeCamera.position.set(center.x + dist, center.y - dist, center.z + dist);
      this.activeCamera.up.set(0, 0, 1);
      this.activeCamera.updateProjectionMatrix();
    } else {
      // Perspectiva
      const dist = maxDim * 1.8;
      this.activeCamera.position.set(center.x + dist, center.y - dist, center.z + dist * 0.8);
      this.activeCamera.up.set(0, 0, 1);
    }
    
    this.controls.update();

    // 6. Forzar renderizado inmediato
    this.renderer.render(this.scene, this.activeCamera);

    // 7. Capturar base64
    const dataUrl = this.renderer.domElement.toDataURL('image/png');

    // 8. Restaurar cámara, controles y frustum
    this.activeCamera.position.copy(originalCamPos);
    this.activeCamera.up.copy(originalCamUp);
    this.controls.target.copy(originalTarget);
    if (isOrtho && originalOrthoParams) {
      this.activeCamera.left = originalOrthoParams.left;
      this.activeCamera.right = originalOrthoParams.right;
      this.activeCamera.top = originalOrthoParams.top;
      this.activeCamera.bottom = originalOrthoParams.bottom;
      this.activeCamera.updateProjectionMatrix();
    }
    this.controls.update();

    // 9. Restaurar visibilidades
    originalVisibilities.forEach(item => {
      item.child.visible = item.visible;
    });
    if (this.gridHelper) this.gridHelper.visible = originalGridVisible;
    if (this.axesHelper) this.axesHelper.visible = originalAxesVisible;

    // 10. Restaurar material de selección
    if (hasOriginalMaterial) {
      mesh.material = tempSelectionMaterial;
    }

    // Volver a renderizar para mostrar la escena original
    this.renderer.render(this.scene, this.activeCamera);

    return dataUrl;
  }

  /**
   * Desplaza cada componente del modelo hacia afuera desde su centro global (Explosión 3D)
   * @param {number} value - Factor de explosión entre 0 y 1
   */
  setExplosionFactor(value) {
    if (!this.originalGlobalCenter) {
      const box = new THREE.Box3().setFromObject(this.modelGroup);
      this.originalGlobalCenter = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      this.modelSize = Math.max(size.x, size.y, size.z);
    }

    const scale = this.modelSize * 0.45; // Factor de desplazamiento adaptativo

    this.modelGroup.children.forEach(child => {
      if (child.geometry) {
        if (!child.geometry.boundingBox) {
          child.geometry.computeBoundingBox();
        }
        const localCenter = new THREE.Vector3();
        child.geometry.boundingBox.getCenter(localCenter);

        // Vector dirección desde el centro original global del modelo al centro original de la pieza
        const dir = new THREE.Vector3().subVectors(localCenter, this.originalGlobalCenter);
        
        if (dir.lengthSq() > 0) {
          dir.normalize();
        } else {
          dir.set(1, 1, 1).normalize();
        }

        // Aplicar desplazamiento a la posición del Mesh de Three.js (la posición inicial es 0,0,0)
        child.position.copy(dir).multiplyScalar(scale * value);
      }
    });

    // Re-renderizar
    this.renderer.render(this.scene, this.activeCamera);
  }

  /**
   * Clasifica cada componente por espesor y le asigna un color codificado de alta visibilidad
   * @param {boolean} enabled - Indica si se debe activar o desactivar el analizador
   * @returns {Array|null} - Listado de espesores detectados y sus colores asociados para la leyenda UI
   */
  setThicknessAnalysis(enabled) {
    this.isThicknessAnalysisActive = enabled;

    const THICKNESS_COLORS = [
      '#f97316', // Coral/Naranja
      '#6366f1', // Índigo
      '#14b8a6', // Turquesa/Cian
      '#ec4899', // Rosado
      '#eab308', // Amarillo
      '#8b5cf6', // Violeta
      '#10b981', // Verde esmeralda
      '#3b82f6'  // Azul rey
    ];

    if (!enabled) {
      // 1. Restaurar materiales originales de capa
      this.modelGroup.children.forEach(child => {
        if (child.isMesh && child.userData.preAnalyzerMaterial) {
          const originalMat = child.userData.preAnalyzerMaterial;
          
          if (child === this.selectedObject) {
            child.userData.originalMaterial = originalMat;
            const selMat = originalMat.clone();
            selMat.emissive = new THREE.Color(0x0084ff);
            selMat.emissiveIntensity = 0.35;
            child.material = selMat;
          } else {
            child.material = originalMat;
          }
          delete child.userData.preAnalyzerMaterial;
        }
      });

      this.renderer.render(this.scene, this.activeCamera);
      return null;
    }

    // 2. Escanear y agrupar espesores reales (la dimensión más pequeña)
    const uniqueThicknesses = [];
    this.modelGroup.children.forEach(child => {
      if (child.isMesh && child.geometry) {
        if (!child.geometry.boundingBox) {
          child.geometry.computeBoundingBox();
        }
        const size = new THREE.Vector3();
        child.geometry.boundingBox.getSize(size);
        const thickness = Math.min(size.x, size.y, size.z);
        const rounded = Math.round(thickness * 10) / 10; // Redondear a un decimal
        
        if (!uniqueThicknesses.includes(rounded)) {
          uniqueThicknesses.push(rounded);
        }
      }
    });

    // Ordenar espesores de menor a mayor
    uniqueThicknesses.sort((a, b) => a - b);

    // Crear mapeo espesor -> color
    const colorMap = {};
    uniqueThicknesses.forEach((t, i) => {
      colorMap[t] = THICKNESS_COLORS[i % THICKNESS_COLORS.length];
    });

    // 3. Aplicar colores por espesor temporalmente
    this.modelGroup.children.forEach(child => {
      if (child.isMesh && child.geometry) {
        const size = new THREE.Vector3();
        child.geometry.boundingBox.getSize(size);
        const thickness = Math.min(size.x, size.y, size.z);
        const rounded = Math.round(thickness * 10) / 10;
        const thickColor = colorMap[rounded];

        // Respaldar material original si no ha sido respaldado ya
        const baseMaterial = child.userData.preAnalyzerMaterial || child.userData.originalMaterial || child.material;
        child.userData.preAnalyzerMaterial = baseMaterial;

        // Crear material de análisis monocromático liso
        const analyzerMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(thickColor),
          roughness: 0.4,
          metalness: 0.1,
          side: THREE.DoubleSide
        });

        if (child === this.selectedObject) {
          child.userData.originalMaterial = analyzerMat;
          const selMat = analyzerMat.clone();
          selMat.emissive = new THREE.Color(0x0084ff);
          selMat.emissiveIntensity = 0.35;
          child.material = selMat;
        } else {
          child.material = analyzerMat;
        }
      }
    });

    this.renderer.render(this.scene, this.activeCamera);

    // Devolver lista de leyenda
    return uniqueThicknesses.map(t => ({
      thickness: t,
      color: colorMap[t]
    }));
  }
}
