import { photoSchema, compilePhoto } from '../../lib/image/media.mjs';
import { imageStyles, renderPhoto } from '../../images/figure.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'source-photo';
export const schema = photoSchema;
export const compile = compilePhoto;
export const render = renderPhoto;
export const styles = imageStyles(id);
export const examples = imageExamples(id);

export { mount } from '../../lib/inspect.mjs';
