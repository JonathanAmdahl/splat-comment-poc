import * as pc from 'playcanvas';

interface OrbitState {
  distance: number;
  yaw: number;
  pitch: number;
  target: pc.Vec3;
  enabled: boolean;
}

export function createCamera(app: pc.AppBase) {
  const entity = new pc.Entity('camera');
  entity.addComponent('camera', {
    clearColor: new pc.Color(0.1, 0.1, 0.1),
    farClip: 1000,
    nearClip: 0.1,
    fov: 60,
  });
  app.root.addChild(entity);

  const state: OrbitState = {
    distance: 5,
    yaw: 0,
    pitch: -15,
    target: new pc.Vec3(0, 0, 0),
    enabled: true,
  };

  let isDragging = false;
  let isPanning = false;
  let lastX = 0;
  let lastY = 0;

  const canvas = app.graphicsDevice.canvas as HTMLCanvasElement;

  const onMouseDown = (e: MouseEvent) => {
    if (!state.enabled) return;
    if (e.button === 0) isDragging = true;
    if (e.button === 2) isPanning = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };

  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) isDragging = false;
    if (e.button === 2) isPanning = false;
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!state.enabled) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    if (isDragging) {
      state.yaw -= dx * 0.3;
      state.pitch = Math.max(-89, Math.min(89, state.pitch - dy * 0.3));
    }

    if (isPanning) {
      const right = new pc.Vec3();
      const up = new pc.Vec3();
      const mat = entity.getWorldTransform();
      right.set(mat.data[0], mat.data[1], mat.data[2]);
      up.set(mat.data[4], mat.data[5], mat.data[6]);

      const panSpeed = state.distance * 0.002;
      state.target.sub(right.mulScalar(dx * panSpeed));
      state.target.add(up.mulScalar(dy * panSpeed));
    }
  };

  const onWheel = (e: WheelEvent) => {
    if (!state.enabled) return;
    e.preventDefault();
    state.distance *= 1 + e.deltaY * 0.001;
    state.distance = Math.max(0.1, Math.min(100, state.distance));
  };

  const onContextMenu = (e: MouseEvent) => e.preventDefault();

  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);

  // Touch support
  let lastTouchDist = 0;
  const onTouchStart = (e: TouchEvent) => {
    if (!state.enabled) return;
    if (e.touches.length === 1) {
      isDragging = true;
      lastX = e.touches[0].clientX;
      lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
      isDragging = false;
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      lastTouchDist = Math.sqrt(dx * dx + dy * dy);
    }
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!state.enabled) return;
    e.preventDefault();
    if (e.touches.length === 1 && isDragging) {
      const dx = e.touches[0].clientX - lastX;
      const dy = e.touches[0].clientY - lastY;
      lastX = e.touches[0].clientX;
      lastY = e.touches[0].clientY;
      state.yaw -= dx * 0.3;
      state.pitch = Math.max(-89, Math.min(89, state.pitch - dy * 0.3));
    } else if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (lastTouchDist > 0) {
        state.distance *= lastTouchDist / dist;
        state.distance = Math.max(0.1, Math.min(100, state.distance));
      }
      lastTouchDist = dist;
    }
  };

  const onTouchEnd = () => {
    isDragging = false;
    lastTouchDist = 0;
  };

  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd);

  // Update camera position each frame
  app.on('update', () => {
    const yawRad = state.yaw * pc.math.DEG_TO_RAD;
    const pitchRad = state.pitch * pc.math.DEG_TO_RAD;

    const x = state.target.x + state.distance * Math.cos(pitchRad) * Math.sin(yawRad);
    const y = state.target.y + state.distance * Math.sin(pitchRad);
    const z = state.target.z + state.distance * Math.cos(pitchRad) * Math.cos(yawRad);

    entity.setPosition(x, y, z);
    entity.lookAt(state.target);
  });

  const cleanup = () => {
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.removeEventListener('touchstart', onTouchStart);
    canvas.removeEventListener('touchmove', onTouchMove);
    canvas.removeEventListener('touchend', onTouchEnd);
  };

  return { entity, state, cleanup };
}
