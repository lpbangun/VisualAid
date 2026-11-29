import { compileEvaluated, evaluatedSchema, schematicFallback } from '../../lib/image/evaluated.mjs';
import { renderPhoto } from '../../lib/image/media.mjs';
import { imageStyles } from '../../lib/image/styles.mjs';
import { imageExamples } from '../../lib/image/examples.mjs';

export const id = 'annotated-illustration';
export const schema = evaluatedSchema(true);
export const compile = (fields, ctx) => compileEvaluated(fields, ctx, 'generated');
export const render = renderPhoto;
export const fallback = schematicFallback;
export const styles = imageStyles(id);
export { mount } from '../../lib/image/mount-parts.mjs';
export const examples = imageExamples(id);
