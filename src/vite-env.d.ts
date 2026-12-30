/// <reference types="vite/client" />

declare module '@micropython/micropython-webassembly-pyscript' {
  export interface MicroPythonInstance {
    FS: {
      writeFile(path: string, data: string | Uint8Array): void;
      readFile(path: string, opts?: { encoding?: 'utf8' | 'binary' }): string | Uint8Array;
      unlink(path: string): void;
    };
    registerJsModule(name: string, obj: Record<string, unknown>): void;
    runPython(code: string): unknown;
    runPythonAsync(code: string): Promise<unknown>;
    pyimport(name: string): unknown;
  }

  export interface LoadMicroPythonOptions {
    pystack?: number;
    heapsize?: number;
    url?: string;
    stdin?: () => number | null;
    stdout?: (chunk: string | Uint8Array) => void;
    stderr?: (chunk: string | Uint8Array) => void;
    linebuffer?: boolean;
  }

  export function loadMicroPython(options?: LoadMicroPythonOptions): Promise<MicroPythonInstance>;
}

declare module '*?url' {
  const src: string;
  export default src;
}
