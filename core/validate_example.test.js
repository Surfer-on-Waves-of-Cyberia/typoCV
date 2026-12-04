import { readFileSync } from "node:fs";
import { validateCv } from "./validate_cv.js";

const exampleUrl = new URL("../docs/cv_example.json", import.meta.url);
const exampleData = JSON.parse(readFileSync(exampleUrl, "utf8"));

const result = validateCv(exampleData);

if (!result.valid) {
  console.error("Validation failed:");
  for (const issue of result.errors) {
    console.error(`- ${issue.path}: ${issue.message}`);
  }
  process.exitCode = 1;
} else {
  console.log("docs/cv_example.json is valid.");
}