import { annotationSchema, compilePhoto } from '../../lib/image/media.mjs';
import { imageStyles, renderPhoto } from '../../images/figure.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'annotated-photo';
export const schema = annotationSchema(false);
export const compile = (fields, ctx) => compilePhoto(fields, ctx, true);
export const render = renderPhoto;
export const fallback = ({ asset, description }) => ({ asset, description });
export const styles = imageStyles(id);
export const examples = imageExamples(id);

export { mount } from '../../lib/inspect.mjs';
