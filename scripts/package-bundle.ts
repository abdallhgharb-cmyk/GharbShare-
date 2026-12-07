import { buildAndroidProjectZip, buildCompleteBundleZip } from '../server/bundlePackager';

async function main() {
  const start = Date.now();
  const androidInfo = await buildAndroidProjectZip();
  const androidKb = (androidInfo.sizeBytes / 1024).toFixed(1);
  console.log(
    `Packaged ${androidInfo.fileName} (${androidKb} KB, ${androidInfo.fileCount} files)`
  );

  const info = await buildCompleteBundleZip();
  const sizeMb = (info.sizeBytes / (1024 * 1024)).toFixed(2);
  console.log(
    `Packaged ${info.fileName} (${sizeMb} MB, includesDist=${info.includesDist}) in ${Date.now() - start}ms`
  );
}

main().catch((err) => {
  console.error('Failed to package ZIP bundle:', err);
  process.exit(1);
});
