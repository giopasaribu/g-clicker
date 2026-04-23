import { IpcMain, app, dialog } from 'electron';
import { getDb, persist } from '../../db/database';
import { projects, nodes, assets } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';

interface GcflowBundle {
  version: number;
  project: Record<string, unknown>;
  nodes: Record<string, unknown>[];
  assets: { id: string; filePath: string; dataBase64: string }[];
}

export function registerScriptHandlers(ipcMain: IpcMain) {
  // Export project as .gcflow JSON bundle (includes asset images as base64)
  ipcMain.handle('scripts:export', (_e, projectId: string) => {
    const db = getDb();
    const project = db.select().from(projects).where(eq(projects.id, projectId)).all()[0];
    if (!project) return null;

    const projectNodes = db.select().from(nodes).where(eq(nodes.projectId, projectId)).all();
    const projectAssets = db.select().from(assets).where(eq(assets.projectId, projectId)).all();

    const assetBundles = projectAssets.map((a) => {
      const absPath = path.join(app.getAppPath(), a.filePath);
      let dataBase64 = '';
      try { dataBase64 = fs.readFileSync(absPath).toString('base64'); } catch {}
      return { id: a.id, filePath: a.filePath, dataBase64 };
    });

    const bundle: GcflowBundle = {
      version: 1,
      project: { ...project, id: project.id, name: project.name, isActive: false },
      nodes: projectNodes.map((n) => ({ ...n })),
      assets: assetBundles,
    };

    return JSON.stringify(bundle, null, 2);
  });

  // Show save dialog and write .gcflow
  ipcMain.handle('scripts:exportToFile', async (_e, projectId: string) => {
    const db = getDb();
    const project = db.select().from(projects).where(eq(projects.id, projectId)).all()[0];
    const { filePath } = await dialog.showSaveDialog({
      title: 'Export Flow',
      defaultPath: `${project?.name ?? 'flow'}.gcflow`,
      filters: [{ name: 'g-clicker Flow', extensions: ['gcflow'] }],
    });
    if (!filePath) return null;

    const bundle = await new Promise<string | null>((res) => {
      ipcMain.emit('scripts:export', null, projectId);
      // inline the same logic
      const p = db.select().from(projects).where(eq(projects.id, projectId)).all()[0];
      if (!p) { res(null); return; }
      const ns = db.select().from(nodes).where(eq(nodes.projectId, projectId)).all();
      const as = db.select().from(assets).where(eq(assets.projectId, projectId)).all();
      const assetBundles = as.map((a) => {
        const absPath = path.join(app.getAppPath(), a.filePath);
        let dataBase64 = '';
        try { dataBase64 = fs.readFileSync(absPath).toString('base64'); } catch {}
        return { id: a.id, filePath: a.filePath, dataBase64 };
      });
      res(JSON.stringify({ version: 1, project: { ...p, isActive: false }, nodes: ns, assets: assetBundles }, null, 2));
    });

    if (!bundle) return null;
    fs.writeFileSync(filePath, bundle, 'utf-8');
    return filePath;
  });

  // Show open dialog and import .gcflow
  ipcMain.handle('scripts:importFromFile', async () => {
    const { filePaths } = await dialog.showOpenDialog({
      title: 'Import Flow',
      filters: [{ name: 'g-clicker Flow', extensions: ['gcflow'] }],
      properties: ['openFile'],
    });
    if (!filePaths[0]) return null;

    const raw = fs.readFileSync(filePaths[0], 'utf-8');
    const bundle: GcflowBundle = JSON.parse(raw);
    return importBundle(bundle);
  });

  // Import from JSON string (drag-drop or clipboard)
  ipcMain.handle('scripts:import', (_e, bundleJson: string) => {
    const bundle: GcflowBundle = JSON.parse(bundleJson);
    return importBundle(bundle);
  });

  // Duplicate project (copies nodes; does NOT copy asset files)
  ipcMain.handle('scripts:duplicate', (_e, projectId: string) => {
    const db = getDb();
    const src = db.select().from(projects).where(eq(projects.id, projectId)).all()[0];
    if (!src) return null;

    const newId = uuidv4();
    db.insert(projects).values({
      id: newId, name: `${src.name} (copy)`,
      isActive: false, createdAt: new Date().toISOString(),
      flowEdgesJson: src.flowEdgesJson,
    }).run();

    const srcNodes = db.select().from(nodes).where(eq(nodes.projectId, projectId)).all();
    for (const n of srcNodes) {
      db.insert(nodes).values({ id: uuidv4(), projectId: newId, type: n.type, configJson: n.configJson }).run();
    }
    persist();
    return newId;
  });

  function importBundle(bundle: GcflowBundle): string {
    const db = getDb();
    const newProjectId = uuidv4();
    const src = bundle.project;

    db.insert(projects).values({
      id: newProjectId,
      name: `${src['name'] ?? 'Imported'} (imported)`,
      isActive: false,
      createdAt: new Date().toISOString(),
      flowEdgesJson: (src['flowEdgesJson'] as string) ?? '[]',
    }).run();

    // Write asset files and re-map IDs
    const idMap = new Map<string, string>();
    for (const a of bundle.assets) {
      const newAssetId = uuidv4();
      idMap.set(a.id, newAssetId);
      const ext = path.extname(a.filePath) || '.png';
      const assetDir = path.join(app.getAppPath(), 'assets', newProjectId);
      fs.mkdirSync(assetDir, { recursive: true });
      const relPath = path.join('assets', newProjectId, `${newAssetId}${ext}`);
      const absPath = path.join(app.getAppPath(), relPath);
      if (a.dataBase64) {
        try { fs.writeFileSync(absPath, Buffer.from(a.dataBase64, 'base64')); } catch {}
      }
      db.insert(assets).values({ id: newAssetId, projectId: newProjectId, filePath: relPath }).run();
    }

    // Import nodes with new project ID and re-mapped asset IDs
    for (const n of bundle.nodes) {
      let configJson = (n['configJson'] as string) ?? '{}';
      // Re-map old asset IDs in configJson
      for (const [oldId, newId] of idMap) {
        configJson = configJson.split(oldId).join(newId);
      }
      db.insert(nodes).values({
        id: uuidv4(),
        projectId: newProjectId,
        type: n['type'] as 'TRIGGER' | 'ACTION' | 'CONDITION',
        configJson,
      }).run();
    }

    persist();
    return newProjectId;
  }
}
