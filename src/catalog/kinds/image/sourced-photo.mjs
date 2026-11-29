import { compileEvaluated, evaluatedSchema } from '../../lib/image/evaluated.mjs';
import { imageStyles, renderPhoto } from '../../images/figure.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'sourced-photo';
export const schema = evaluatedSchema(false);
export const compile = (fields, ctx) => compileEvaluated(fields, ctx, 'sourced');
export const render = renderPhoto;
export const fallback = fields => fields;
export const styles = imageStyles(id);
export const examples = imageExamples(id);

export { mount } from '../../lib/inspect.mjs';
