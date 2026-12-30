import { MicropythonFsHex } from '@microbit/microbit-fs';
import { MAQUEEN_PY } from '../sim/runtime/pyModules';
import type { ProjectFile } from '../sim/runtime/RuntimeProtocol';

export interface HexBuildResult {
  hex: string;
  bundledFiles: string[];
  usedBytes: number;
  totalBytes: number;
}

let cachedV2FirmwareHex: string | null = null;

/**
 * Determine whether any project file imports the `maqueen` helper module.
 */
export function projectUsesMaqueen(files: ProjectFile[]): boolean {
  return files.some((f) => /\b(?:import\s+maqueen\b|from\s+maqueen\b)/.test(f.content));
}

/**
 * Pack `main.py`, all custom student `.py` modules, and pure-MicroPython `maqueen.py`
 * (automatically included whenever imported and not overridden by a custom `maqueen.py`)
 * into a genuine, flashable BBC micro:bit V2 MicroPython Intel HEX file.
 *
 * 100% DOM-free so it can be unit- and round-trip-tested directly in Node/Vitest.
 */
export function buildMicrobitV2Hex(
  baseFirmwareHex: string,
  files: ProjectFile[],
  options: { includeMaqueen?: 'auto' | 'always' | 'never' } = {}
): HexBuildResult {
  const mode = options.includeMaqueen ?? 'auto';
  const fs = new MicropythonFsHex(baseFirmwareHex);

  const normalizedFiles = files
    .map((f) => ({
      name: f.name.replace(/^\/+/, '').trim(),
      content: f.content,
    }))
    .filter((f) => f.name.length > 0);

  const hasCustomMaqueen = normalizedFiles.some((f) => f.name === 'maqueen.py');
  const shouldBundleBuiltinMaqueen =
    !hasCustomMaqueen &&
    (mode === 'always' || (mode === 'auto' && projectUsesMaqueen(normalizedFiles)));

  const bundledFiles: string[] = [];

  if (shouldBundleBuiltinMaqueen) {
    fs.write('maqueen.py', MAQUEEN_PY.trimStart());
    bundledFiles.push('maqueen.py (built-in)');
  }

  for (const file of normalizedFiles) {
    // microbit-fs rejects empty 0-byte files; pad blank modules with a comment
    const safeContent = file.content.trim().length > 0 ? file.content : '# empty module\n';
    try {
      fs.write(file.name, safeContent);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`Could not pack "${file.name}" into micro:bit V2 filesystem: ${detail}`);
    }
    bundledFiles.push(file.name);
  }

  let hex: string;
  try {
    hex = fs.getIntelHex();
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Project exceeds BBC micro:bit V2 MicroPython filesystem limit (${fs.getStorageUsed()}/${fs.getStorageSize()} bytes): ${detail}`
    );
  }
  return {
    hex,
    bundledFiles,
    usedBytes: fs.getStorageUsed(),
    totalBytes: fs.getStorageSize(),
  };
}

/**
 * Fetch the bundled MIT-licensed micropython-microbit-v2.hex firmware locally
 * from `public/firmware/micropython-microbit-v2.hex` and download a ready-to-flash `.hex`.
 */
export async function downloadProjectAsMicrobitHex(
  projectName: string,
  files: ProjectFile[]
): Promise<{ filename: string; bundledFiles: string[]; usedBytes: number; totalBytes: number }> {
  if (!cachedV2FirmwareHex) {
    const base = import.meta.env?.BASE_URL ?? '/';
    const firmwareUrl = `${base.endsWith('/') ? base : `${base}/`}firmware/micropython-microbit-v2.hex`;
    const resp = await fetch(firmwareUrl);
    if (!resp.ok) {
      throw new Error(`Could not load micro:bit V2 firmware image (HTTP ${resp.status}).`);
    }
    cachedV2FirmwareHex = await resp.text();
  }

  const result = buildMicrobitV2Hex(cachedV2FirmwareHex, files, { includeMaqueen: 'auto' });
  const slug =
    projectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'maqueen-project';
  const filename = `${slug}-microbit-v2.hex`;

  const blob = new Blob([result.hex], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);

  return {
    filename,
    bundledFiles: result.bundledFiles,
    usedBytes: result.usedBytes,
    totalBytes: result.totalBytes,
  };
}
