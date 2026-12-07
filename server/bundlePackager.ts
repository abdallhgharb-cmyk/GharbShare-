import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

export interface BundleInfo {
  ready: boolean;
  fileName: string;
  sizeBytes: number;
  builtAt: number | null;
  includesDist: boolean;
  includesSource: boolean;
  downloadUrl: string;
}

const BUNDLE_FILE_NAME = 'GharbShare_Complete_Bundle.zip';

export function getBundleFilePath(rootDir = process.cwd()): string {
  return path.resolve(rootDir, 'public', 'download', BUNDLE_FILE_NAME);
}

export function getBundleInfo(rootDir = process.cwd()): BundleInfo {
  const bundlePath = getBundleFilePath(rootDir);
  const distDir = path.resolve(rootDir, 'dist');
  const srcDir = path.resolve(rootDir, 'src');
  const exists = fs.existsSync(bundlePath);
  const stat = exists ? fs.statSync(bundlePath) : null;

  return {
    ready: Boolean(exists && stat && stat.size > 0),
    fileName: BUNDLE_FILE_NAME,
    sizeBytes: stat ? stat.size : 0,
    builtAt: stat ? stat.mtimeMs : null,
    includesDist: fs.existsSync(distDir),
    includesSource: fs.existsSync(srcDir),
    downloadUrl: '/api/download/full-project',
  };
}

function buildQuickStartReadme(): string {
  return [
    'غارب شار (Gharb Share) - Complete Project & Production Bundle',
    '================================================================',
    '',
    'This ZIP archive includes both:',
    '1. Full Source Code (src/, server/, server.ts, package.json, public/)',
    '2. Pre-built Production Output (dist/) ready for immediate serving',
    '',
    'Quick Start (Development / Full-Stack Server):',
    '  1. npm install',
    '  2. npm run dev        (starts Express + Vite on http://localhost:3000)',
    '',
    'Production Run (using included dist/ bundle):',
    '  1. npm install --omit=dev',
    '  2. NODE_ENV=production PORT=3000 npx tsx server.ts',
    '',
    'Rebuilding & Re-packaging:',
    '  npm run package',
    '',
  ].join('\n');
}

export async function buildCompleteBundleZip(options?: {
  rootDir?: string;
}): Promise<BundleInfo> {
  const rootDir = options?.rootDir || process.cwd();
  const bundlePath = getBundleFilePath(rootDir);
  const bundleDir = path.dirname(bundlePath);
  fs.mkdirSync(bundleDir, { recursive: true });

  const zip = new JSZip();
  const excludedTopDirs = new Set([
    'node_modules',
    '.git',
    '.aistudio',
    '.cache',
  ]);

  const addDirectoryToZip = (
    currentDir: string,
    zipFolder: JSZip,
    relativeDir = ''
  ) => {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!relativeDir && excludedTopDirs.has(entry.name)) continue;
      if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;

      const fullPath = path.join(currentDir, entry.name);
      const relPath = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        const subFolder = zipFolder.folder(entry.name);
        if (subFolder) {
          addDirectoryToZip(fullPath, subFolder, relPath);
        }
      } else if (entry.isFile()) {
        // Avoid recursive ZIP inclusion & temporary lock files
        if (entry.name.endsWith('.zip') || entry.name.endsWith('.tmp')) continue;
        // Skip duplicate APK payloads inside dist/ since public/ already retains source copies
        if (relPath.startsWith('dist/') && entry.name.endsWith('.apk')) continue;

        const content = fs.readFileSync(fullPath);
        zipFolder.file(entry.name, content);
      }
    }
  };

  addDirectoryToZip(rootDir, zip, '');
  zip.file('README_RUN.txt', buildQuickStartReadme());

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const tempPath = `${bundlePath}.tmp`;
  fs.writeFileSync(tempPath, buffer);
  fs.renameSync(tempPath, bundlePath);

  return getBundleInfo(rootDir);
}

export async function buildAndroidProjectZip(rootDir = process.cwd()): Promise<{
  fileName: string;
  sizeBytes: number;
  fileCount: number;
}> {
  const androidSrcDir = path.resolve(rootDir, 'android_src', 'project_src');
  const outputZipPath = path.resolve(rootDir, 'public', 'GharbShare_Android_Project.zip');
  if (!fs.existsSync(androidSrcDir)) {
    throw new Error(`Android source directory not found: ${androidSrcDir}`);
  }

  fs.mkdirSync(path.dirname(outputZipPath), { recursive: true });
  const zip = new JSZip();
  let fileCount = 0;

  const excludedDirs = new Set(['.gradle', 'build', '.idea', '.aistudio']);

  const walk = (dir: string, folder: JSZip, isRoot = false) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (isRoot && excludedDirs.has(entry.name)) continue;
      if (entry.name === '.gradle' || entry.name === 'build') continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const sub = folder.folder(entry.name);
        if (sub) walk(fullPath, sub, false);
      } else if (entry.isFile()) {
        folder.file(entry.name, fs.readFileSync(fullPath));
        fileCount++;
      }
    }
  };

  walk(androidSrcDir, zip, true);

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const tempPath = `${outputZipPath}.tmp`;
  fs.writeFileSync(tempPath, buffer);
  fs.renameSync(tempPath, outputZipPath);

  return {
    fileName: 'GharbShare_Android_Project.zip',
    sizeBytes: buffer.length,
    fileCount,
  };
}
