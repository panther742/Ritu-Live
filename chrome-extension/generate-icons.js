/**
 * Generates PNG icons for Ritu Chrome Extension using node-canvas or pure standard PNG buffer
 */
import fs from 'fs';
import path from 'path';

// Minimal 1x1 or patterned PNG generator
function createSolidPngBuffer(size, r, g, b) {
  // A minimal valid PNG buffer generator
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  
  // We can write valid PNG chunks: IHDR, IDAT, IEND
  // For standard compatibility, we can generate a small RGBA buffer
  const width = size;
  const height = size;
  
  // Minimal PNG creation without external canvas dependency
  // Using uncompressed raw zlib deflate
  import('zlib').then(zlib => {
    // Generate image data with raw filter byte 0 per scanline
    const rawData = Buffer.alloc(height * (1 + width * 4));
    let offset = 0;
    
    const center = size / 2;
    const radius = size * 0.42;

    for (let y = 0; y < height; y++) {
      rawData[offset++] = 0; // filter type 0 (None)
      for (let x = 0; x < width; x++) {
        const dx = x - center;
        const dy = y - center;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist <= radius) {
          // Inner orange glow
          rawData[offset++] = 255; // R
          rawData[offset++] = 78;  // G
          rawData[offset++] = 0;   // B
          rawData[offset++] = 255; // A
        } else if (dist <= radius + 2) {
          // Border
          rawData[offset++] = 255;
          rawData[offset++] = 140;
          rawData[offset++] = 50;
          rawData[offset++] = 180;
        } else {
          // Transparent / Dark
          rawData[offset++] = 24;
          rawData[offset++] = 24;
          rawData[offset++] = 27;
          rawData[offset++] = 240;
        }
      }
    }

    zlib.deflate(rawData, (err, compressedData) => {
      if (err) throw err;

      // IHDR chunk
      const ihdr = Buffer.alloc(13);
      ihdr.writeUInt32BE(width, 0);
      ihdr.writeUInt32BE(height, 4);
      ihdr[8] = 8; // 8-bit depth
      ihdr[9] = 6; // RGBA color type
      ihdr[10] = 0; // compression
      ihdr[11] = 0; // filter
      ihdr[12] = 0; // interlace

      const ihdrChunk = createChunk('IHDR', ihdr);
      const idatChunk = createChunk('IDAT', compressedData);
      const iendChunk = createChunk('IEND', Buffer.alloc(0));

      const pngBuffer = Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);

      const dir = path.join(process.cwd(), 'chrome-extension', 'icons');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `icon-${size}.png`), pngBuffer);
      console.log(`Generated icon-${size}.png (${size}x${size})`);
    });
  });
}

function createChunk(type, data) {
  const length = data.length;
  const chunk = Buffer.alloc(8 + length + 4);
  chunk.writeUInt32BE(length, 0);
  chunk.write(type, 4, 4, 'ascii');
  data.copy(chunk, 8);
  
  const crc = calculateCrc(Buffer.concat([Buffer.from(type, 'ascii'), data]));
  chunk.writeUInt32BE(crc, 8 + length);
  return chunk;
}

// Standard CRC32 table & calculation
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[i] = c;
}

function calculateCrc(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

[16, 32, 48, 128].forEach(size => {
  createSolidPngBuffer(size, 255, 78, 0);
});
