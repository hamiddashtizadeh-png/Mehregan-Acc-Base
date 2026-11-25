import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

function createSolidPng(width, height) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR Chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // Bit depth
  ihdr[9] = 6; // Color type (RGBA)
  ihdr[10] = 0; // Compression
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Interlace

  const ihdrChunk = createChunk('IHDR', ihdr);

  // Raw Image Data (Filter byte + RGBA for each pixel)
  const rowSize = 1 + width * 4;
  const rawData = Buffer.alloc(height * rowSize);
  const cornerRadius = width * 0.22;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowSize;
    rawData[rowOffset] = 0; // Filter type None
    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 4;

      // Rounded-square alpha mask
      const nx = x + 0.5;
      const ny = y + 0.5;
      let inside = true;
      const dxL = cornerRadius - nx;
      const dxR = nx - (width - cornerRadius);
      const dyT = cornerRadius - ny;
      const dyB = ny - (height - cornerRadius);
      if (dxL > 0 && dyT > 0 && dxL * dxL + dyT * dyT > cornerRadius * cornerRadius) inside = false;
      if (dxR > 0 && dyT > 0 && dxR * dxR + dyT * dyT > cornerRadius * cornerRadius) inside = false;
      if (dxL > 0 && dyB > 0 && dxL * dxL + dyB * dyB > cornerRadius * cornerRadius) inside = false;
      if (dxR > 0 && dyB > 0 && dxR * dxR + dyB * dyB > cornerRadius * cornerRadius) inside = false;

      if (!inside) {
        rawData[pxOffset] = 0;
        rawData[pxOffset + 1] = 0;
        rawData[pxOffset + 2] = 0;
        rawData[pxOffset + 3] = 0;
        continue;
      }

      // Normalized coords [-1, 1]
      const ux = (nx / width) * 2 - 1;
      const uy = (ny / height) * 2 - 1;
      const radial = Math.sqrt(ux * ux + uy * uy);

      // Emerald + Deep Navy background gradient
      let r = Math.max(8, Math.min(35, Math.floor(15 + (1 - radial) * 14)));
      let g = Math.max(20, Math.min(95, Math.floor(35 + (1 - radial) * 48)));
      let b = Math.max(35, Math.min(115, Math.floor(58 + (1 - radial) * 42)));

      // Crisp emerald border ring
      if (Math.abs(ux) > 0.86 || Math.abs(uy) > 0.86) {
        r = 16;
        g = 185;
        b = 129;
      }

      // Stylized "M" emblem in bright emerald/cyan & gold accent diamond
      const inLeftPillar = ux >= -0.52 && ux <= -0.34 && uy >= -0.45 && uy <= 0.45;
      const inRightPillar = ux >= 0.34 && ux <= 0.52 && uy >= -0.45 && uy <= 0.45;
      const inLeftDiag = ux >= -0.42 && ux <= 0.04 && Math.abs(uy - (ux * 0.95 + 0.08)) <= 0.12 && uy >= -0.42 && uy <= 0.22;
      const inRightDiag = ux >= -0.04 && ux <= 0.42 && Math.abs(uy - (-ux * 0.95 + 0.08)) <= 0.12 && uy >= -0.42 && uy <= 0.22;
      const inDiamond = Math.abs(ux) + Math.abs(uy - 0.34) <= 0.14;

      if (inDiamond) {
        r = 250;
        g = 204;
        b = 21;
      } else if (inLeftPillar || inRightPillar || inLeftDiag || inRightDiag) {
        r = 52;
        g = 211;
        b = 153;
      }

      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = 255;
    }
  }

  const compressedData = zlib.deflateSync(rawData);
  const idatChunk = createChunk('IDAT', compressedData);
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function buildMultiResIco(entries) {
  // ICONDIR (6 bytes) + ICONDIRENTRY (16 bytes each)
  const count = entries.length;
  const headerSize = 6 + count * 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(count, 4);

  let offset = headerSize;
  const buffers = [header];

  entries.forEach(({ size, png }, idx) => {
    const entryOffset = 6 + idx * 16;
    header[entryOffset] = size >= 256 ? 0 : size;
    header[entryOffset + 1] = size >= 256 ? 0 : size;
    header[entryOffset + 2] = 0; // Color count
    header[entryOffset + 3] = 0; // Reserved
    header.writeUInt16LE(1, entryOffset + 4); // Color planes
    header.writeUInt16LE(32, entryOffset + 6); // Bits per pixel
    header.writeUInt32LE(png.length, entryOffset + 8);
    header.writeUInt32LE(offset, entryOffset + 12);
    offset += png.length;
    buffers.push(png);
  });

  return Buffer.concat(buffers);
}

function createChunk(type, data) {
  const len = data.length;
  const buf = Buffer.alloc(4 + 4 + len + 4);
  buf.writeUInt32BE(len, 0);
  buf.write(type, 4, 4, 'ascii');
  data.copy(buf, 8);

  const crc32 = calcCrc32(buf.subarray(4, 8 + len));
  buf.writeUInt32BE(crc32, 8 + len);
  return buf;
}

function calcCrc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      if (crc & 1) {
        crc = (crc >>> 1) ^ 0xedb88320;
      } else {
        crc = crc >>> 1;
      }
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function run() {
  const sizes = [
    { name: 'pwa-192x192.png', size: 192 },
    { name: 'pwa-512x512.png', size: 512 },
    { name: 'pwa-maskable-512x512.png', size: 512 },
    { name: 'apple-touch-icon.png', size: 180 },
  ];

  for (const { name, size } of sizes) {
    const filePath = path.join(publicDir, name);
    const pngBuf = createSolidPng(size, size);
    fs.writeFileSync(filePath, pngBuf);
    console.log(`Generated ${name} (${size}x${size})`);
  }

  const icoEntries = [16, 32, 48, 64, 256].map((size) => ({
    size,
    png: createSolidPng(size, size),
  }));
  const icoBuffer = buildMultiResIco(icoEntries);
  fs.writeFileSync(path.join(publicDir, 'mehregan.ico'), icoBuffer);
  fs.writeFileSync(path.join(publicDir, 'favicon.ico'), icoBuffer);
  console.log('Generated multi-resolution Windows ICO: mehregan.ico & favicon.ico');
}

run().catch(console.error);
