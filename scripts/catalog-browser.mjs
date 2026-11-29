import { readFileSync } from 'node:fs';
import { scriptJSON } from '../src/catalog/index.mjs';

// An import map keeps the atlas one file without a bundler. Only known,
// browser-safe checked-in modules are in this graph. No writer input becomes
// a module name or source, and no runtime filesystem or network is used.
export function offlineModuleGraph() {
  const root = new URL('../src/catalog/', import.meta.url);
  const imports = Object.create(null);
  function add(url) {
    if (!url.href.startsWith(root.href) || !url.pathname.endsWith('.mjs')) throw new Error(`Not a local catalog browser module: ${url}`);
    const id = `va-offline/${url.href.slice(root.href.length)}`;
    if (!Object.hasOwn(imports, id)) {
      imports[id] = null;
      const source = readFileSync(url, 'utf8').replace(/^(\s*(?:import|export)\s+[^;]*?\sfrom\s+)(['"])([^'"\r\n]+)\2/gm,
        (_, prefix, quote, module) => `${prefix}${JSON.stringify(add(new URL(module, url)))}`);
      imports[id] = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
    }
    return id;
  }
  return { module: path => JSON.stringify(add(new URL(path, root))), map: () => scriptJSON({ imports }) };
}
