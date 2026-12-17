import Ajv from "ajv/dist/2020.js";
import { cvSchema } from "./cv_schema.js";

const ajv = new Ajv({ allErrors: true });
const compiledValidator = ajv.compile(cvSchema);

/**
 * Validates a typoCV data object against cv_schema.js
 * Pure function: does not read files or mutate inputs
 *
 * @param {unknown} data
 * @returns {{ valid: boolean, errors: Array<{ path: string, message: string }> }}
 */

export function formatValidationError(err) {
  const path = err.path || "/";
  const msg = err.message || "Invalid value";

  // Friendly error translation for common schema validation paths
  if (path.startsWith("/basics/")) {
    const field = path.replace("/basics/", "");
    return `Basics (${field}): ${msg}`;
  }
  const match = path.match(/^\/(experience|education|projects|skills|languages|achievements)\/(\d+)\/(.*)$/);
  if (match) {
    const [, section, indexStr, field] = match;
    const index = parseInt(indexStr, 10) + 1;
    const sectionName = section.charAt(0).toUpperCase() + section.slice(1, -1); // e.g. Experience, Education
    return `${sectionName} #${index} (${field}): ${msg}`;
  }
  return `${path}: ${msg}`;
}

export function validateCv(data) {
  const valid = compiledValidator(data);

  if (valid) {
    return { valid: true, errors: [] };
  }

  const errors = (compiledValidator.errors ?? []).map((err) => ({
    path: err.instancePath || "/",
    message: err.message || "Invalid value"
  }));

  return { valid: false, errors };
}