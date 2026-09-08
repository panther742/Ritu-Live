/**
 * Packages the Ritu AI Chrome Extension into Ritu-AI-Extension.zip
 */
import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';

export function packageExtension() {
  const sourceDir = path.join(process.cwd(), 'chrome-extension');
  const publicDir = path.join(process.cwd(), 'public');
  const rootZipPath = path.join(process.cwd(), 'Ritu-AI-Extension.zip');
  const publicZipPath = path.join(publicDir, 'Ritu-AI-Extension.zip');

  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const zip = new AdmZip();
  
  // Add all extension files
  const filesToAdd = [
    'manifest.json',
    'background.js',
    'content.js',
    'floating-widget.css',
    'popup.html',
    'popup.js',
    'popup.css',
    'sidepanel.html',
    'sidepanel.js',
    'sidepanel.css',
    'README.md'
  ];

  filesToAdd.forEach(file => {
    const filePath = path.join(sourceDir, file);
    if (fs.existsSync(filePath)) {
      zip.addLocalFile(filePath);
    }
  });

  // Add icons folder
  const iconsDir = path.join(sourceDir, 'icons');
  if (fs.existsSync(iconsDir)) {
    zip.addLocalFolder(iconsDir, 'icons');
  }

  zip.writeZip(rootZipPath);
  zip.writeZip(publicZipPath);

  console.log(`[Ritu Extension] Successfully built and packaged ${publicZipPath}`);
}

// Run if called directly
packageExtension();
