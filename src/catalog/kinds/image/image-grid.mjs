import { gridSchema, compileGrid } from '../../lib/image/media.mjs';
import { imageStyles, renderGrid } from '../../images/figure.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'image-grid';
export const schema = gridSchema;
export const compile = compileGrid;
export const render = renderGrid;
export const fallback = ({ patchMap }) => patchMap ? { ...patchMap, mode: 'patch' } : null;
export const styles = imageStyles(id);
export const examples = imageExamples(id);

export { mount } from '../../lib/inspect.mjs';
