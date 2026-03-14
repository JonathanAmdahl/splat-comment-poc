import * as pc from 'playcanvas';

// Minecraft-like first-person controller with WASD, sprint, jump, and head bob

const WALK_SPEED = 4.3;       // blocks/sec in Minecraft
const SPRINT_SPEED = 5.6;     // sprinting speed
const SPRINT_JUMP_SPEED = 7.1; // sprint-jumping is fastest (like Minecraft)
const JUMP_VELOCITY = 8.0;    // upward impulse
const GRAVITY = -24.0;        // gravity (slightly exaggerated for game feel)
const GROUND_Y = 0;           // ground plane
const EYE_HEIGHT = 1.62;      // Minecraft eye height
const MOUSE_SENSITIVITY = 0.15;
const ACCELERATION = 25.0;    // how fast you reach full speed
const DECELERATION = 12.0;    // how fast you slow down (friction)
const AIR_CONTROL = 0.3;      // reduced control while airborne
const SPRINT_FOV = 75;        // FOV when sprinting
const NORMAL_FOV = 60;        // default FOV
const FOV_LERP_SPEED = 8.0;   // FOV transition speed

// Head bob parameters (Minecraft-style)
const BOB_FREQUENCY_WALK = 8.0;
const BOB_FREQUENCY_SPRINT = 10.0;
const BOB_AMPLITUDE_X = 0.05;
const BOB_AMPLITUDE_Y = 0.07;
const BOB_SPRINT_MULTIPLIER = 1.4;

export interface WalkState {
  enabled: boolean;
  position: pc.Vec3;
  yaw: number;
  pitch: number;
  isSprinting: boolean;
  isGrounded: boolean;
}

export function createWalkController(app: pc.AppBase, cameraEntity: pc.Entity) {
  const canvas = app.graphicsDevice.canvas as HTMLCanvasElement;

  const state: WalkState = {
    enabled: false,
    position: new pc.Vec3(0, EYE_HEIGHT, 5),
    yaw: 180,
    pitch: 0,
    isSprinting: false,
    isGrounded: true,
  };

  // Physics
  let velocityY = 0;
  const velocity = new pc.Vec3(0, 0, 0);

  // Input state
  const keys: Record<string, boolean> = {};
  let lastWPress = 0;
  const DOUBLE_TAP_WINDOW = 300; // ms

  // Head bob
  let bobTimer = 0;
  let currentBobX = 0;
  let currentBobY = 0;

  // FOV animation
  let currentFov = NORMAL_FOV;

  // Pointer lock
  let isLocked = false;

  const requestLock = () => {
    if (state.enabled && !isLocked) {
      canvas.requestPointerLock();
    }
  };

  const onPointerLockChange = () => {
    isLocked = document.pointerLockElement === canvas;
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!state.enabled || !isLocked) return;

    state.yaw -= e.movementX * MOUSE_SENSITIVITY;
    state.pitch = Math.max(-89, Math.min(89, state.pitch - e.movementY * MOUSE_SENSITIVITY));
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!state.enabled) return;

    const key = e.code;

    // Double-tap W to sprint — only count fresh presses (key was up, now down)
    if (key === 'KeyW' && !keys['KeyW']) {
      const now = performance.now();
      if (now - lastWPress < DOUBLE_TAP_WINDOW) {
        state.isSprinting = true;
      }
      lastWPress = now;
    }

    keys[key] = true;

    // Jump
    if (key === 'Space' && state.isGrounded) {
      e.preventDefault();
      velocityY = JUMP_VELOCITY;
      state.isGrounded = false;
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    const key = e.code;
    keys[key] = false;

    // Stop sprinting when W is released
    if (key === 'KeyW') {
      state.isSprinting = false;
    }
  };

  // Prevent default for game keys
  const onKeyDownPrevent = (e: KeyboardEvent) => {
    if (!state.enabled) return;
    if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
      e.preventDefault();
    }
  };

  canvas.addEventListener('click', requestLock);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  document.addEventListener('keydown', onKeyDownPrevent);

  // Frame update
  const onUpdate = (dt: number) => {
    if (!state.enabled) return;

    // Clamp dt to avoid huge jumps
    dt = Math.min(dt, 0.05);

    const yawRad = state.yaw * pc.math.DEG_TO_RAD;

    // Movement direction from keys (relative to camera yaw)
    const inputForward = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
    const inputRight = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);

    // Can only sprint moving forward
    if (inputForward <= 0) {
      state.isSprinting = false;
    }

    // Sprint-jumping is the fastest mode — airborne while sprinting gets a speed boost
    const isSprintJumping = state.isSprinting && !state.isGrounded;
    const speed = isSprintJumping
      ? SPRINT_JUMP_SPEED
      : state.isSprinting
        ? SPRINT_SPEED
        : WALK_SPEED;

    // Calculate desired velocity in world space
    const forward = new pc.Vec3(-Math.sin(yawRad), 0, -Math.cos(yawRad));
    const right = new pc.Vec3(Math.cos(yawRad), 0, -Math.sin(yawRad));

    const desiredVel = new pc.Vec3();
    if (inputForward !== 0 || inputRight !== 0) {
      desiredVel.add(forward.clone().mulScalar(inputForward));
      desiredVel.add(right.clone().mulScalar(inputRight));
      desiredVel.normalize().mulScalar(speed);
    }

    // Smooth acceleration/deceleration — less control in air (like Minecraft)
    const isMoving = inputForward !== 0 || inputRight !== 0;
    const groundAccel = isMoving ? ACCELERATION : DECELERATION;
    const lerpRate = state.isGrounded ? groundAccel : groundAccel * AIR_CONTROL;

    velocity.x += (desiredVel.x - velocity.x) * Math.min(1, lerpRate * dt);
    velocity.z += (desiredVel.z - velocity.z) * Math.min(1, lerpRate * dt);

    // Stop completely when very slow (only on ground)
    if (!isMoving && state.isGrounded && Math.abs(velocity.x) < 0.01 && Math.abs(velocity.z) < 0.01) {
      velocity.x = 0;
      velocity.z = 0;
    }

    // Apply horizontal movement
    state.position.x += velocity.x * dt;
    state.position.z += velocity.z * dt;

    // Gravity & vertical movement
    velocityY += GRAVITY * dt;
    state.position.y += velocityY * dt;

    // Ground collision
    if (state.position.y <= GROUND_Y + EYE_HEIGHT) {
      state.position.y = GROUND_Y + EYE_HEIGHT;
      velocityY = 0;
      state.isGrounded = true;
    }

    // Head bob
    const horizontalSpeed = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z);
    if (horizontalSpeed > 0.5 && state.isGrounded) {
      const freq = state.isSprinting ? BOB_FREQUENCY_SPRINT : BOB_FREQUENCY_WALK;
      const ampMult = state.isSprinting ? BOB_SPRINT_MULTIPLIER : 1.0;
      const speedRatio = horizontalSpeed / speed;

      bobTimer += dt * freq * speedRatio;

      const targetBobX = Math.cos(bobTimer) * BOB_AMPLITUDE_X * ampMult;
      const targetBobY = Math.abs(Math.sin(bobTimer)) * BOB_AMPLITUDE_Y * ampMult;

      // Smooth bob transitions
      currentBobX += (targetBobX - currentBobX) * Math.min(1, 15 * dt);
      currentBobY += (targetBobY - currentBobY) * Math.min(1, 15 * dt);
    } else {
      // Decay bob when stopped or airborne
      currentBobX *= 1 - Math.min(1, 8 * dt);
      currentBobY *= 1 - Math.min(1, 8 * dt);
      if (Math.abs(currentBobX) < 0.001) currentBobX = 0;
      if (Math.abs(currentBobY) < 0.001) currentBobY = 0;
    }

    // FOV animation (sprint zoom)
    const targetFov = state.isSprinting && horizontalSpeed > 1 ? SPRINT_FOV : NORMAL_FOV;
    currentFov += (targetFov - currentFov) * Math.min(1, FOV_LERP_SPEED * dt);
    if (cameraEntity.camera) {
      cameraEntity.camera.fov = currentFov;
    }

    // Apply camera transform
    const pitchRad = state.pitch * pc.math.DEG_TO_RAD;

    // Base position + head bob offset (bob in camera-local space)
    const camRight = new pc.Vec3(Math.cos(yawRad), 0, -Math.sin(yawRad));
    const camUp = new pc.Vec3(0, 1, 0);

    const finalX = state.position.x + camRight.x * currentBobX;
    const finalY = state.position.y + currentBobY;
    const finalZ = state.position.z + camRight.z * currentBobX;

    cameraEntity.setPosition(finalX, finalY, finalZ);

    // Look direction
    const lookX = finalX - Math.cos(pitchRad) * Math.sin(yawRad);
    const lookY = finalY + Math.sin(pitchRad);
    const lookZ = finalZ - Math.cos(pitchRad) * Math.cos(yawRad);

    cameraEntity.lookAt(new pc.Vec3(lookX, lookY, lookZ));

    // Slight roll on head bob for extra Minecraft feel
    const rollAngle = -currentBobX * 15; // degrees
    cameraEntity.rotateLocal(0, 0, rollAngle);
  };

  app.on('update', onUpdate);

  const cleanup = () => {
    canvas.removeEventListener('click', requestLock);
    document.removeEventListener('pointerlockchange', onPointerLockChange);
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('keydown', onKeyDownPrevent);
    app.off('update', onUpdate);

    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
  };

  // Transition from orbit to walk: place the player at the current camera position
  const enterWalkMode = () => {
    const pos = cameraEntity.getPosition().clone();
    state.position.copy(pos);
    state.yaw = 180;
    state.pitch = 0;
    velocityY = 0;
    velocity.set(0, 0, 0);
    state.isSprinting = false;
    state.isGrounded = true;
    bobTimer = 0;
    currentBobX = 0;
    currentBobY = 0;
    currentFov = NORMAL_FOV;
    state.enabled = true;
  };

  const exitWalkMode = () => {
    state.enabled = false;
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
  };

  return { state, cleanup, enterWalkMode, exitWalkMode };
}
