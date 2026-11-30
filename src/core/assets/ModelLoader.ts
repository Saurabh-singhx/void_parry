import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EMBEDDED_MODELS } from 'virtual:embedded-models';

/**
 * Generic binary glTF (.glb) asset loader supporting both static HTTP fetch
 * and single-file embedded base64 data buffers.
 */
export class ModelLoader {
  private readonly gltfLoader = new GLTFLoader();

  public async loadBuffer(url: string): Promise<ArrayBuffer | null> {
    const embeddedB64 = EMBEDDED_MODELS[url];
    if (embeddedB64) {
      const bin = atob(embeddedB64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes.buffer;
    }
    const res = await fetch(url);
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') ?? '';
    if (ct.includes('text/html')) return null;
    return await res.arrayBuffer();
  }

  public async loadGlb(url: string): Promise<GLTF | null> {
    try {
      const buf = await this.loadBuffer(url);
      if (!buf) return null;
      return await this.gltfLoader.parseAsync(buf, '');
    } catch {
      return null;
    }
  }
}
