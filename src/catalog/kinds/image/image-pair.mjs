import { imageFramesSchema, compileFrames } from '../../lib/image/media.mjs';
import { imageStyles, renderFrames } from '../../images/figure.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'image-pair';
export const schema = imageFramesSchema(2, 2);
export const compile = compileFrames;
export const render = (spec, ctx) => renderFrames(spec, ctx, 'pair');
export const styles = imageStyles(id);
export const examples = imageExamples(id);

export { mount } from '../../lib/inspect.mjs';
