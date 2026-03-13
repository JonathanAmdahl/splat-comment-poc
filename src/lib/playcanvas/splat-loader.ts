import * as pc from 'playcanvas';

export function loadSplatFile(
  app: pc.AppBase,
  file: File
): Promise<pc.Entity> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const filename = file.name.toLowerCase();

    const asset = new pc.Asset(file.name, 'gsplat', {
      url,
      filename,
    });

    asset.on('load', () => {
      const entity = new pc.Entity('splat');
      entity.addComponent('gsplat', {
        asset,
        unified: true,
      });
      app.root.addChild(entity);

      // Enable GSplat IDs for picking
      app.scene.gsplat.enableIds = true;

      URL.revokeObjectURL(url);
      resolve(entity);
    });

    asset.on('error', (err: string) => {
      URL.revokeObjectURL(url);
      reject(new Error(err));
    });

    app.assets.add(asset);
    app.assets.load(asset);
  });
}
