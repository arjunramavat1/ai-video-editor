const fs = require('fs/promises');
const path = require('path');

const STORAGE_SUBDIRS = ['projects', 'videos', 'audio', 'output', 'temp'];

/**
 * Resolved absolute path to storage root (from STORAGE_PATH env).
 * @returns {string}
 */
function getStorageRoot() {
  const rel = process.env.STORAGE_PATH || './storage';
  return path.resolve(process.cwd(), rel);
}

/**
 * Ensure all storage subdirectories exist.
 * @returns {Promise<void>}
 */
async function ensureDirectories() {
  const root = getStorageRoot();
  await fs.mkdir(root, { recursive: true });
  for (const sub of STORAGE_SUBDIRS) {
    await fs.mkdir(path.join(root, sub), { recursive: true });
  }
  console.log('[FileManager] Storage directories ready at', root);
}

/**
 * Build path under storage for a given type and filename.
 * @param {'projects'|'videos'|'audio'|'output'|'temp'} type
 * @param {string} filename
 * @returns {string}
 */
function generatePath(type, filename) {
  if (!STORAGE_SUBDIRS.includes(type)) {
    throw new Error(`Invalid storage type: ${type}`);
  }
  return path.join(getStorageRoot(), type, filename);
}

/**
 * Save project JSON to storage/projects/{id}.json
 * @param {string} id
 * @param {object} data
 * @returns {Promise<string>} absolute file path
 */
async function saveProject(id, data) {
  const safeId = String(id).replace(/[^a-zA-Z0-9-_]/g, '');
  const filePath = generatePath('projects', `${safeId}.json`);
  const payload = { ...data, id: safeId, updatedAt: new Date().toISOString() };
  await fs.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf8');
  return filePath;
}

/**
 * Load project by id.
 * @param {string} id
 * @returns {Promise<object|null>}
 */
async function loadProject(id) {
  const safeId = String(id).replace(/[^a-zA-Z0-9-_]/g, '');
  const filePath = generatePath('projects', `${safeId}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

/**
 * List all projects sorted by updatedAt/createdAt descending.
 * @returns {Promise<object[]>}
 */
async function listProjects() {
  const dir = path.join(getStorageRoot(), 'projects');
  let names = [];
  try {
    names = await fs.readdir(dir);
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
  const jsonFiles = names.filter((n) => n.endsWith('.json'));
  const projects = [];
  for (const name of jsonFiles) {
    const id = name.replace(/\.json$/, '');
    try {
      const p = await loadProject(id);
      if (p) projects.push(p);
    } catch {
      /* skip corrupt */
    }
  }
  projects.sort(
    (a, b) =>
      new Date(b.updatedAt || b.createdAt || 0).getTime() -
      new Date(a.updatedAt || a.createdAt || 0).getTime()
  );
  return projects;
}

/**
 * Delete project file.
 * @param {string} id
 * @returns {Promise<boolean>} true if removed
 */
async function deleteProject(id) {
  const safeId = String(id).replace(/[^a-zA-Z0-9-_]/g, '');
  const filePath = generatePath('projects', `${safeId}.json`);
  try {
    await fs.unlink(filePath);
    return true;
  } catch (e) {
    if (e.code === 'ENOENT') return false;
    throw e;
  }
}

/**
 * Recursively sum file sizes under a directory (best-effort).
 * @param {string} dir
 * @returns {Promise<number>} bytes
 */
async function dirSizeBytes(dir) {
  let total = 0;
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      total += await dirSizeBytes(full);
    } else if (ent.isFile()) {
      try {
        const st = await fs.stat(full);
        total += st.size;
      } catch {
        /* ignore */
      }
    }
  }
  return total;
}

/**
 * Count files in directory (non-recursive).
 * @param {string} dir
 * @returns {Promise<number>}
 */
async function countFilesInDir(dir) {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries.filter((e) => e.isFile()).length;
  } catch {
    return 0;
  }
}

/**
 * Aggregate storage stats.
 * @returns {Promise<{ totalProjects: number, totalVideos: number, diskUsageMB: number }>}
 */
async function getStats() {
  const root = getStorageRoot();
  const totalProjects = await countFilesInDir(path.join(getStorageRoot(), 'projects'));
  const totalVideos = await countFilesInDir(path.join(getStorageRoot(), 'videos'));
  const bytes = await dirSizeBytes(root);
  const diskUsageMB = Math.round((bytes / (1024 * 1024)) * 100) / 100;
  return { totalProjects, totalVideos, diskUsageMB };
}

module.exports = {
  ensureDirectories,
  saveProject,
  loadProject,
  listProjects,
  deleteProject,
  generatePath,
  getStats,
  getStorageRoot,
};
