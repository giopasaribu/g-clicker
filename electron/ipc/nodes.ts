import { IpcMain } from 'electron';
import { getDb, persist } from '../../db/database';
import { nodes, projects } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

export function registerNodeHandlers(ipcMain: IpcMain) {
  ipcMain.handle('nodes:listByProject', (_e, projectId: string) => {
    return getDb().select().from(nodes).where(eq(nodes.projectId, projectId)).all();
  });

  ipcMain.handle('nodes:upsert', (_e, node: typeof nodes.$inferInsert) => {
    const id = node.id ?? uuidv4();
    getDb()
      .insert(nodes)
      .values({ ...node, id })
      .onConflictDoUpdate({ target: nodes.id, set: { type: node.type, configJson: node.configJson } })
      .run();
    persist();
    return id;
  });

  ipcMain.handle('nodes:delete', (_e, id: string) => {
    getDb().delete(nodes).where(eq(nodes.id, id)).run();
    persist();
    return true;
  });

  ipcMain.handle('nodes:deleteByProject', (_e, projectId: string) => {
    getDb().delete(nodes).where(eq(nodes.projectId, projectId)).run();
    persist();
    return true;
  });

  ipcMain.handle('nodes:saveFlow', (
    _e,
    projectId: string,
    nodeRows: { id: string; type: string; configJson: string }[],
    edgesJson: string,
  ) => {
    const db = getDb();
    db.delete(nodes).where(eq(nodes.projectId, projectId)).run();
    for (const n of nodeRows) {
      db.insert(nodes).values({
        id: n.id,
        projectId,
        type: n.type as 'TRIGGER' | 'ACTION' | 'CONDITION',
        configJson: n.configJson,
      }).run();
    }
    db.update(projects).set({ flowEdgesJson: edgesJson }).where(eq(projects.id, projectId)).run();
    persist();
    return true;
  });
}
