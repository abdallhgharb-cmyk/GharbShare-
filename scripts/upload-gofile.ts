import fs from 'node:fs';
import path from 'node:path';
import { buildCompleteBundleZip, getBundleFilePath, getBundleInfo } from '../server/bundlePackager';

async function uploadToGoFile() {
  const rootDir = process.cwd();
  let info = getBundleInfo(rootDir);

  if (!info.ready) {
    console.log('Bundle not found or empty. Building complete ZIP bundle first...');
    info = await buildCompleteBundleZip({ rootDir });
  }

  const bundlePath = getBundleFilePath(rootDir);
  const fileName = info.fileName;
  const fileSizeMb = (info.sizeBytes / (1024 * 1024)).toFixed(2);
  console.log(`Bundle ready: ${bundlePath} (${fileSizeMb} MB)`);

  // 1. Get best server from GoFile
  console.log('Fetching best GoFile server...');
  const serverRes = await fetch('https://api.gofile.io/servers');
  const serverData = await serverRes.json();

  if (!serverData.status || serverData.status !== 'ok' || !serverData.data?.servers?.length) {
    throw new Error(`Failed to fetch GoFile servers: ${JSON.stringify(serverData)}`);
  }

  const server = serverData.data.servers[0].name;
  const uploadUrl = `https://${server}.gofile.io/uploadFile`;
  console.log(`Target GoFile server: ${server} (${uploadUrl})`);

  // 2. Read file buffer
  const fileBuffer = fs.readFileSync(bundlePath);
  const blob = new Blob([fileBuffer]);
  const formData = new FormData();
  formData.append('file', blob, fileName);

  // 3. Upload to GoFile
  console.log('Uploading archive to GoFile (this may take a few seconds for ~20MB)...');
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    body: formData,
  });

  const uploadResult = await uploadRes.json();
  if (uploadResult.status === 'ok' && uploadResult.data?.downloadPage) {
    console.log('\n========================================');
    console.log('🎉 GOFILE UPLOAD SUCCESSFUL!');
    console.log(`Download Page URL: ${uploadResult.data.downloadPage}`);
    console.log('========================================\n');
    
    // Write download link to a text file for easy reference
    const linkRecordPath = path.resolve(rootDir, 'public', 'gofile_link.txt');
    fs.writeFileSync(linkRecordPath, uploadResult.data.downloadPage, 'utf-8');
  } else {
    console.error('GoFile upload failed:', uploadResult);
    process.exit(1);
  }
}

uploadToGoFile().catch((err) => {
  console.error('Error during GoFile upload script:', err);
  process.exit(1);
});
