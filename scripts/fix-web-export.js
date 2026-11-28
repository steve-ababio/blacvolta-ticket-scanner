const fs = require('fs');
const path = require('path');

const distDir = path.resolve(__dirname, '..', 'dist');
const assetsDir = path.join(distDir, 'assets');
const oldNodeModulesDir = path.join(assetsDir, 'node_modules');
const newVendorDir = path.join(assetsDir, 'vendor');

console.log('[fix-web-export] Starting post-export asset relocation...');

if (!fs.existsSync(distDir)) {
  console.error('[fix-web-export] Error: dist/ directory not found!');
  process.exit(1);
}

// 1. Rename dist/assets/node_modules -> dist/assets/vendor (or merge if exists)
if (fs.existsSync(oldNodeModulesDir)) {
  if (fs.existsSync(newVendorDir)) {
    fs.rmSync(newVendorDir, { recursive: true, force: true });
  }
  fs.renameSync(oldNodeModulesDir, newVendorDir);
  console.log('[fix-web-export] Renamed assets/node_modules -> assets/vendor');
} else if (fs.existsSync(newVendorDir)) {
  console.log('[fix-web-export] assets/vendor already exists.');
} else {
  console.warn('[fix-web-export] Warning: Neither assets/node_modules nor assets/vendor found in dist.');
}

// 2. Recursively find all text files (.js, .html, .css, .json, .map) in dist and patch references
function getAllFiles(dir, fileList = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      getAllFiles(fullPath, fileList);
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (['.js', '.html', '.css', '.json', '.map'].includes(ext)) {
        fileList.push(fullPath);
      }
    }
  }
  return fileList;
}

const targetFiles = getAllFiles(distDir);
let patchedCount = 0;

for (const file of targetFiles) {
  try {
    const content = fs.readFileSync(file, 'utf8');
    // Match /assets/node_modules/ or assets/node_modules/ or encoded versions
    if (content.includes('assets/node_modules') || content.includes('assets%2Fnode_modules')) {
      const replaced = content
        .replace(/assets\/node_modules/g, 'assets/vendor')
        .replace(/assets%2Fnode_modules/g, 'assets%2Fvendor');
      fs.writeFileSync(file, replaced, 'utf8');
      patchedCount++;
    }
  } catch (err) {
    console.error(`[fix-web-export] Failed to process ${file}:`, err.message);
  }
}

console.log(`[fix-web-export] Finished! Patched asset paths in ${patchedCount} files.`);
