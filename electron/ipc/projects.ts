import { IpcMain } from 'electron';
import { getDb, persist } from '../../db/database';
import { projects } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

export function registerProjectHandlers(ipcMain: IpcMain) {
  ipcMain.handle('projects:list', () => {
    return getDb().select().from(projects).all();
  });

  ipcMain.handle('projects:get', (_e, id: string) => {
    const rows = getDb().select().from(projects).where(eq(projects.id, id)).all();
    return rows[0] ?? null;
  });

  ipcMain.handle('projects:create', (_e, name: string) => {
    const id = uuidv4();
    const createdAt = new Date().toISOString();
    getDb().insert(projects).values({ id, name, isActive: false, createdAt }).run();
    persist();
    return { id, name, isActive: false, createdAt };
  });

  ipcMain.handle('projects:update', (_e, id: string, patch: Partial<typeof projects.$inferInsert>) => {
    getDb().update(projects).set(patch).where(eq(projects.id, id)).run();
    persist();
    return true;
  });

  ipcMain.handle('projects:delete', (_e, id: string) => {
    getDb().delete(projects).where(eq(projects.id, id)).run();
    persist();
    return true;
  });

  ipcMain.handle('projects:setActive', (_e, id: string, active: boolean) => {
    getDb().update(projects).set({ isActive: false }).run();
    if (active) {
      getDb().update(projects).set({ isActive: true }).where(eq(projects.id, id)).run();
    }
    persist();
    return true;
  });
}
