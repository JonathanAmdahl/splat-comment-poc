import * as pc from 'playcanvas';

export class PickerManager {
  private picker: pc.Picker;
  private app: pc.AppBase;
  private camera: pc.CameraComponent;
  private pickerScale = 0.5;

  constructor(app: pc.AppBase, camera: pc.CameraComponent) {
    this.app = app;
    this.camera = camera;
    this.picker = new pc.Picker(app, 1, 1, true);
  }

  async pick(
    screenX: number,
    screenY: number
  ): Promise<{ worldPoint: pc.Vec3 } | null> {
    const canvas = this.app.graphicsDevice.canvas as HTMLCanvasElement;
    const w = Math.max(1, Math.floor(canvas.clientWidth * this.pickerScale));
    const h = Math.max(1, Math.floor(canvas.clientHeight * this.pickerScale));
    this.picker.resize(w, h);

    const worldLayer = this.app.scene.layers.getLayerByName('World');
    if (!worldLayer) return null;

    this.picker.prepare(this.camera, this.app.scene, [worldLayer]);

    const sx = screenX * this.pickerScale;
    const sy = screenY * this.pickerScale;

    const [worldPoint, selection] = await Promise.all([
      this.picker.getWorldPointAsync(sx, sy),
      this.picker.getSelectionAsync(sx, sy, 2, 2),
    ]);

    if (!worldPoint || selection.length === 0) return null;

    return { worldPoint };
  }

  destroy() {
    this.picker.destroy();
  }
}
