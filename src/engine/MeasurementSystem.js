import * as THREE from 'three';

export class MeasurementSystem {
  constructor(sceneManager, onUpdateCallback) {
    this.sceneManager = sceneManager;
    this.onUpdate = onUpdateCallback;

    // Puntos de medición seleccionados (máximo 2)
    // Cada elemento: { worldPosition: Vector3, snapped: boolean, localVertex: Vector3 }
    this.selectedPoints = [];

    this.raycaster = new THREE.Raycaster();
    
    // Configurar raycaster para capturar también líneas/curvas con un radio de tolerancia táctil
    this.raycaster.params.Line = { threshold: 2.0 }; 

    // Grupo de Three.js para albergar los marcadores y líneas visuales de cota
    this.visualsGroup = new THREE.Group();
    this.sceneManager.scene.add(this.visualsGroup);

    // Umbral de aproximación en píxeles para snap táctil
    this.snapThresholdPixels = 28;

    this.isActive = false;
  }

  activate() {
    this.isActive = true;
    this.clear();
  }

  deactivate() {
    this.isActive = false;
    this.clear();
  }

  /**
   * Procesa un toque en pantalla y calcula el punto geométrico con snap
   */
  handlePointerDown(clientX, clientY, rect) {
    if (!this.isActive) return;

    // 1. Convertir coordenadas a Normalized Device Coordinates (NDC) [-1, 1]
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;

    const camera = this.sceneManager.activeCamera;
    this.raycaster.setFromCamera(new THREE.Vector2(x, y), camera);

    // 2. Intersectar objetos del modelo
    const intersects = this.raycaster.intersectObjects(this.sceneManager.modelGroup.children, true);

    if (intersects.length > 0) {
      const intersection = intersects[0];
      const intersectPoint = intersection.point;
      const object = intersection.object;

      let finalPoint = intersectPoint.clone();
      let isSnapped = false;

      // 3. Algoritmo de Snap Inteligente a Vértice en Espacio de Pantalla
      if (object.geometry && object.geometry.userData && object.geometry.userData.vertices) {
        const vertices = object.geometry.userData.vertices;
        let closestVertex = null;
        let minScreenDist = Infinity;
        let closestWorldVertex = null;

        // Recorrer vértices cacheados en local
        for (let i = 0; i < vertices.length; i++) {
          const localVert = vertices[i];
          // Transformar vértice local a coordenadas del mundo 3D
          const worldVert = localVert.clone().applyMatrix4(object.matrixWorld);
          
          // Proyectar el vértice del mundo a coordenadas de pantalla [-1, 1]
          const screenPos = worldVert.clone().project(camera);
          
          // Convertir a píxeles absolutos relativos al canvas
          const pixelX = ((screenPos.x + 1) * rect.width) / 2 + rect.left;
          const pixelY = ((-screenPos.y + 1) * rect.height) / 2 + rect.top;

          // Distancia euclidiana entre el toque táctil y el vértice en pantalla
          const dist = Math.hypot(pixelX - clientX, pixelY - clientY);

          if (dist < minScreenDist) {
            minScreenDist = dist;
            closestVertex = localVert;
            closestWorldVertex = worldVert;
          }
        }

        // Si el vértice más cercano en pantalla está dentro del radio de snap
        if (minScreenDist < this.snapThresholdPixels && closestWorldVertex) {
          finalPoint.copy(closestWorldVertex);
          isSnapped = true;
        }
      }

      // 4. Gestionar el estado de puntos (Máximo 2 puntos)
      if (this.selectedPoints.length >= 2) {
        // Si ya hay dos puntos, reiniciamos e iniciamos una nueva cota
        this.selectedPoints = [];
      }

      this.selectedPoints.push({
        worldPosition: finalPoint,
        snapped: isSnapped
      });

      // 5. Re-renderizar marcadores
      this.updateVisuals();
      this.triggerUpdate();
    }
  }

  /**
   * Actualiza los elementos gráficos en 3D (esferas de apoyo y línea de cota)
   */
  updateVisuals() {
    // Limpiar gráficos anteriores
    this.clearVisuals();

    // Crear esferas para cada punto
    this.selectedPoints.forEach((pt, index) => {
      // Esfera pequeña de snap táctil
      const size = this.getSphereSize();
      const geom = new THREE.SphereGeometry(size, 16, 16);
      const mat = new THREE.MeshBasicMaterial({
        color: pt.snapped ? '#0084ff' : '#b0b7c3', // Rhino Blue para snap de vértice preciso, Engineering Silver para intersección libre
        depthTest: false, // Dibujar encima de la geometría para excelente legibilidad móvil
        transparent: true,
        opacity: 0.95
      });
      
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.copy(pt.worldPosition);
      mesh.renderOrder = 999; // Prioridad alta de dibujo
      this.visualsGroup.add(mesh);
    });

    // Si tenemos dos puntos, trazar la línea entre ellos
    if (this.selectedPoints.length === 2) {
      const p1 = this.selectedPoints[0].worldPosition;
      const p2 = this.selectedPoints[1].worldPosition;

      const points = [p1, p2];
      const geom = new THREE.BufferGeometry().setFromPoints(points);
      
      // Línea de cota en Engineering Silver elegante y minimalista
      const mat = new THREE.LineBasicMaterial({
        color: '#cfd6e2', // Engineering Silver de marca
        linewidth: 3,
        depthTest: false,
        transparent: true,
        opacity: 0.95
      });

      const line = new THREE.Line(geom, mat);
      line.renderOrder = 998;
      this.visualsGroup.add(line);
    }
  }

  /**
   * Calcula el tamaño dinámico de la esfera del marcador 
   * adaptado a la escala actual del modelo para evitar que sea gigante o invisible.
   */
  getSphereSize() {
    const box = new THREE.Box3().setFromObject(this.sceneManager.modelGroup);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    
    // Retornamos una escala de esfera correspondiente al 0.6% de la dimensión máxima del modelo
    return maxDim > 0 ? maxDim * 0.0075 : 1.5;
  }

  triggerUpdate() {
    let distance = null;
    let labelPos = null;

    if (this.selectedPoints.length === 2) {
      const p1 = this.selectedPoints[0].worldPosition;
      const p2 = this.selectedPoints[1].worldPosition;
      
      // Calcular distancia euclidiana exacta en milímetros (mm)
      distance = p1.distanceTo(p2);

      // Calcular punto medio en 3D para posicionar la etiqueta flotante
      const midPoint = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      
      // Proyectar el punto medio en la pantalla 2D
      const camera = this.sceneManager.activeCamera;
      const projected = midPoint.clone().project(camera);
      
      labelPos = {
        x: projected.x,
        y: projected.y
      };
    }

    if (this.onUpdate) {
      this.onUpdate({
        points: this.selectedPoints,
        distance: distance,
        labelPosition: labelPos
      });
    }
  }

  /**
   * Actualiza en tiempo real la proyección 2D de la etiqueta al orbitar o mover la cámara
   */
  updateLabelProjection() {
    if (this.selectedPoints.length === 2 && this.onUpdate) {
      const p1 = this.selectedPoints[0].worldPosition;
      const p2 = this.selectedPoints[1].worldPosition;
      
      const midPoint = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      const camera = this.sceneManager.activeCamera;
      const projected = midPoint.clone().project(camera);

      this.onUpdate({
        points: this.selectedPoints,
        distance: p1.distanceTo(p2),
        labelPosition: {
          x: projected.x,
          y: projected.y
        }
      });
    }
  }

  clearVisuals() {
    this.visualsGroup.children.forEach(child => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
    this.visualsGroup.clear();
  }

  clear() {
    this.selectedPoints = [];
    this.clearVisuals();
    this.triggerUpdate();
  }
}
