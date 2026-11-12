import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

/**
 * Generates a smooth 2D mesh-gradient PNG data URI matching the reference
 * atmospheric wallpaper (misty slate-grey top-left, sunlit champagne horizon on right,
 * warm sandstone center, and deep espresso-amber base).
 */
function createAtmosphericPngDataUri(): string {
  const width = 32;
  const height = 48;

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

  // Raw scanlines: each row starts with filter byte 0, followed by R,G,B,A
  const rawLen = height * (1 + width * 4);
  const raw = new Uint8Array(rawLen);

  let offset = 0;
  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1);
    raw[offset++] = 0; // No filter

    for (let x = 0; x < width; x++) {
      const nx = x / (width - 1);

      // Top sky: cool slate mist on left (#7B8386) -> sunlit warm ivory on right (#E4D6C8)
      const topR = lerp(123, 228, Math.pow(nx, 0.85));
      const topG = lerp(131, 214, Math.pow(nx, 0.85));
      const topB = lerp(134, 200, Math.pow(nx, 0.85));

      // Upper-mid horizon (ny ~ 0.35): warm sandstone (#B8987E) -> bright sunlit glow (#F2DFCE)
      const horizonR = lerp(184, 242, Math.pow(nx, 0.75));
      const horizonG = lerp(152, 223, Math.pow(nx, 0.75));
      const horizonB = lerp(126, 206, Math.pow(nx, 0.75));

      // Lower-mid bronze (ny ~ 0.68): warm bronze (#7E5A3F) -> amber shadow (#593B24)
      const midR = lerp(126, 89, nx);
      const midG = lerp(90, 59, nx);
      const midB = lerp(63, 36, nx);

      // Deep espresso base (ny = 1.0): (#21160F) -> (#140C07)
      const botR = lerp(33, 20, nx);
      const botG = lerp(22, 12, nx);
      const botB = lerp(15, 7, nx);

      let r: number;
      let g: number;
      let b: number;

      if (ny < 0.35) {
        const t = ny / 0.35;
        r = lerp(topR, horizonR, t);
        g = lerp(topG, horizonG, t);
        b = lerp(topB, horizonB, t);
      } else if (ny < 0.7) {
        const t = (ny - 0.35) / 0.35;
        r = lerp(horizonR, midR, t);
        g = lerp(horizonG, midG, t);
        b = lerp(horizonB, midB, t);
      } else {
        const t = (ny - 0.7) / 0.3;
        r = lerp(midR, botR, t);
        g = lerp(midG, botG, t);
        b = lerp(midB, botB, t);
      }

      raw[offset++] = clampByte(r);
      raw[offset++] = clampByte(g);
      raw[offset++] = clampByte(b);
      raw[offset++] = 255;
    }
  }

  // Adler-32 checksum for zlib wrapper
  let s1 = 1;
  let s2 = 0;
  for (let i = 0; i < raw.length; i++) {
    s1 = (s1 + raw[i]) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  const adler = ((s2 << 16) | s1) >>> 0;

  // Uncompressed zlib block (CMF=0x78, FLG=0x01, BFINAL+BTYPE=0x01, LEN, NLEN, data, adler32)
  const zLen = 2 + 5 + raw.length + 4;
  const zlib = new Uint8Array(zLen);
  zlib[0] = 0x78;
  zlib[1] = 0x01;
  zlib[2] = 0x01;
  zlib[3] = raw.length & 0xff;
  zlib[4] = (raw.length >> 8) & 0xff;
  const nlen = ~raw.length & 0xffff;
  zlib[5] = nlen & 0xff;
  zlib[6] = (nlen >> 8) & 0xff;
  zlib.set(raw, 7);
  zlib[7 + raw.length] = (adler >>> 24) & 0xff;
  zlib[8 + raw.length] = (adler >>> 16) & 0xff;
  zlib[9 + raw.length] = (adler >>> 8) & 0xff;
  zlib[10 + raw.length] = adler & 0xff;

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c >>> 0;
  }

  const crc32 = (bytes: Uint8Array) => {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };

  const makeChunk = (type: string, data: Uint8Array) => {
    const chunk = new Uint8Array(12 + data.length);
    const len = data.length;
    chunk[0] = (len >>> 24) & 0xff;
    chunk[1] = (len >>> 16) & 0xff;
    chunk[2] = (len >>> 8) & 0xff;
    chunk[3] = len & 0xff;
    for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
    chunk.set(data, 8);
    const crc = crc32(chunk.subarray(4, 8 + len));
    chunk[8 + len] = (crc >>> 24) & 0xff;
    chunk[9 + len] = (crc >>> 16) & 0xff;
    chunk[10 + len] = (crc >>> 8) & 0xff;
    chunk[11 + len] = crc & 0xff;
    return chunk;
  };

  const ihdr = new Uint8Array(13);
  ihdr[3] = width;
  ihdr[7] = height;
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const cIHDR = makeChunk('IHDR', ihdr);
  const cIDAT = makeChunk('IDAT', zlib);
  const cIEND = makeChunk('IEND', new Uint8Array(0));

  const png = new Uint8Array(
    sig.length + cIHDR.length + cIDAT.length + cIEND.length
  );
  let p = 0;
  png.set(sig, p);
  p += sig.length;
  png.set(cIHDR, p);
  p += cIHDR.length;
  png.set(cIDAT, p);
  p += cIDAT.length;
  png.set(cIEND, p);

  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let base64 = '';
  for (let i = 0; i < png.length; i += 3) {
    const b0 = png[i];
    const b1 = i + 1 < png.length ? png[i + 1] : 0;
    const b2 = i + 2 < png.length ? png[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    base64 += chars[(triplet >> 18) & 0x3f];
    base64 += chars[(triplet >> 12) & 0x3f];
    base64 += i + 1 < png.length ? chars[(triplet >> 6) & 0x3f] : '=';
    base64 += i + 2 < png.length ? chars[triplet & 0x3f] : '=';
  }

  return `data:image/png;base64,${base64}`;
}

const ATMOSPHERIC_BG_URI = createAtmosphericPngDataUri();

interface AmbientScreenBackgroundProps {
  imageUri?: string | null;
  children: React.ReactNode;
}

/**
 * Full-screen atmospheric frosted-glass canvas matching the reference aesthetic.
 * Notice: No dark scrim overlay is placed above the background so the page content
 * sits directly on the clean atmospheric backdrop.
 */
export function AmbientScreenBackground({
  imageUri,
  children,
}: AmbientScreenBackgroundProps) {
  return (
    <View style={styles.container}>
      <Image
        source={{ uri: ATMOSPHERIC_BG_URI }}
        style={StyleSheet.absoluteFillObject}
        resizeMode="stretch"
      />
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={[StyleSheet.absoluteFillObject, { opacity: 0.45 }]}
          blurRadius={30}
          resizeMode="cover"
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#5E4736',
  },
});
