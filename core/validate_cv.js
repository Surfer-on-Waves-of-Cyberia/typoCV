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