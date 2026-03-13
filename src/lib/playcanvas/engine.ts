import * as pc from 'playcanvas';

export async function initializeApp(canvas: HTMLCanvasElement): Promise<pc.AppBase> {
  const gfxOptions = {
    deviceTypes: ['webgl2', 'webgl1'] as string[],
    glslangUrl: '/glslang/glslang.js',
    twgslUrl: '/twgsl/twgsl.js',
    antialias: false,
  };

  const device = await pc.createGraphicsDevice(canvas, gfxOptions);

  const appOptions = new pc.AppOptions();
  appOptions.graphicsDevice = device;
  appOptions.componentSystems = [
    pc.CameraComponentSystem,
    pc.GSplatComponentSystem,
    pc.RenderComponentSystem,
    pc.LightComponentSystem,
    pc.ScriptComponentSystem,
  ];
  appOptions.resourceHandlers = [
    pc.TextureHandler,
    pc.ContainerHandler,
    pc.GSplatHandler,
    pc.ScriptHandler,
  ];

  const app = new pc.AppBase(canvas);
  app.init(appOptions);
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
  app.setCanvasResolution(pc.RESOLUTION_AUTO);
  app.start();

  const resize = () => app.resizeCanvas();
  window.addEventListener('resize', resize);

  app.on('destroy', () => {
    window.removeEventListener('resize', resize);
  });

  return app;
}
