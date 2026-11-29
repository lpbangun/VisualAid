import { imageFramesSchema, compileFrames, renderFrames } from '../../lib/image/media.mjs';
import { imageStyles } from '../../lib/image/styles.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'image-sequence';
export const schema = imageFramesSchema(2, 6, true);
export const compile = compileFrames;
export const render = (spec, ctx) => renderFrames(spec, ctx, 'sequence');
export const fallback = ({ frames, links }) => ({ sequence: frames.map(f => f.entity), links });
export const styles = imageStyles(id);
export const examples = imageExamples(id);
