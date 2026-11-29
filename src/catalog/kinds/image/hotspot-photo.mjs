import { annotationSchema, compilePhoto } from '../../lib/image/media.mjs';
import { imageStyles, renderPhoto } from '../../images/figure.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'hotspot-photo';
export const schema = annotationSchema(true);
export const compile = (fields, ctx) => compilePhoto(fields, ctx, true);
export const render = renderPhoto;
export const fallback = ({ annotations, ...fields }) => ({ ...fields, annotations: annotations.map(mark => ({ ...mark, type: 'callout' })) });
export const styles = imageStyles(id);
export const examples = imageExamples(id);

export { mount } from '../../lib/inspect.mjs';
