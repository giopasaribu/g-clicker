import { IpcMain, app } from 'electron';
import { getDb, persist } from '../../db/database';
import { assets } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';

export function registerAssetHandlers(ipcMain: IpcMain) {
  ipcMain.handle('assets:listByProject', (_e, projectId: string) => {
    return getDb().select().from(assets).where(eq(assets.projectId, projectId)).all();
  });

  ipcMain.handle('assets:save', (_e, projectId: string, buffer: Buffer, filename: string) => {
    const id = uuidv4();
    const assetDir = path.join(app.getAppPath(), 'assets', projectId);
    fs.mkdirSync(assetDir, { recursive: true });

    const ext = path.extname(filename) || '.png';
    const relPath = path.join('assets', projectId, `${id}${ext}`);
    const absPath = path.join(app.getAppPath(), relPath);

    fs.writeFileSync(absPath, buffer);
    getDb().insert(assets).values({ id, projectId, filePath: relPath }).run();
    persist();
    return { id, filePath: relPath };
  });

  ipcMain.handle('assets:delete', (_e, id: string) => {
    const rows = getDb().select().from(assets).where(eq(assets.id, id)).all();
    if (rows[0]) {
      const absPath = path.join(app.getAppPath(), rows[0].filePath);
      if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
      getDb().delete(assets).where(eq(assets.id, id)).run();
      persist();
    }
    return true;
  });
}
