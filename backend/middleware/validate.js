import { ApiError } from '../utils/ApiError.js';

/**
 * Validates req.body against a zod schema. On success, req.body is replaced with
 * the parsed (trimmed, coerced, whitelisted) data, so unknown fields never reach
 * the database. On failure, responds 422 with `{ errors: { field: message } }`.
 */
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const errors = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] ?? 'form';
      errors[field] ??= issue.message;
    }
    return next(new ApiError(422, 'Please fix the highlighted fields.', errors));
  }
  req.body = result.data;
  next();
};
