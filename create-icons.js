const zlib = require("zlib");
const fs = require("fs");
const path = require("path");

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      if (crc & 1) crc = (crc >>> 1) ^ 0xedb88320;
      else crc >>>= 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createGreenPNG(size, filename) {
  // RGB pixel data with filter byte at start of each row
  const rowLen = size * 3 + 1;
  const pixels = Buffer.alloc(size * rowLen);
  for (let y = 0; y < size; y++) {
    const row = y * rowLen;
    pixels[row] = 0; // filter type: None
    for (let x = 0; x < size; x++) {
      const px = row + 1 + x * 3;
      pixels[px] = 26;    // R
      pixels[px + 1] = 107; // G
      pixels[px + 2] = 60;  // B
    }
  }

  const compressed = zlib.deflateSync(pixels);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 2; // color type: RGB
  // bytes 10-12 are zero (compression, filter, interlace)

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    makeChunk("IHDR", ihdrData),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);

  fs.writeFileSync(filename, png);
  console.log(`Created ${filename} (${size}x${size})`);
}

const publicDir = path.join(__dirname, "frontend", "public");
if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

createGreenPNG(192, path.join(publicDir, "icon-192.png"));
createGreenPNG(512, path.join(publicDir, "icon-512.png"));
