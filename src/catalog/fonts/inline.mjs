import { readFileSync } from 'node:fs';

// Standalone examples place the shared frame stylesheet in an inline <style>;
// resolve its checked-in faces before moving it away from its original URL.
export const fontNotice = readFileSync(new URL('./OFL.txt', import.meta.url), 'utf8');
export function inlineFrame(frameURL) {
  return readFileSync(frameURL, 'utf8').replace(/url\('(\.\/fonts\/[a-z0-9-]+\.woff2)'\)/g,
    (_, path) => `url('data:font/woff2;base64,${readFileSync(new URL(path, frameURL)).toString('base64')}')`);
}
