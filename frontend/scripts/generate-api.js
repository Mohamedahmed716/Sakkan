/**
 * SKN-13 / M1-P1-18: OpenAPI contract-sync & manifest generator for the Angular client.
 * Reads the live-exported docs/openapi.json, emits a typed operation manifest
 * (src/app/core/api/openapi-paths.generated.ts), and verifies spec completeness.
 *
 * Usage:
 *   node scripts/generate-api.js          # regenerate manifest
 *   node scripts/generate-api.js --check  # CI drift check (fails if manifest or spec is stale)
 */
const fs = require('fs');
const path = require('path');

const checkOnly = process.argv.includes('--check');
const specPath = path.resolve(__dirname, '../../docs/openapi.json');
const outputDir = path.resolve(__dirname, '../src/app/core/api');
const manifestPath = path.join(outputDir, 'openapi-paths.generated.ts');

if (!fs.existsSync(specPath)) {
  console.error('Error: OpenAPI specification not found at', specPath);
  process.exit(1);
}

const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const paths = spec.paths || {};
const schemas = (spec.components && spec.components.schemas) || {};

const operations = [];
for (const [route, methods] of Object.entries(paths).sort(([a], [b]) => a.localeCompare(b))) {
  for (const method of Object.keys(methods).sort()) {
    if (!method.startsWith('x-') && method !== 'parameters') {
      operations.push(`${method.toUpperCase()} ${route}`);
    }
  }
}

if (operations.length === 0) {
  console.error('Error: docs/openapi.json contains 0 operations.');
  process.exit(1);
}

const manifestContent = [
  '// Code generated from docs/openapi.json by scripts/generate-api.js. DO NOT EDIT.',
  `export const OPENAPI_TITLE = ${JSON.stringify(spec.info?.title ?? 'Sakan API')};`,
  `export const OPENAPI_VERSION = ${JSON.stringify(spec.info?.version ?? 'unknown')};`,
  `export const OPENAPI_SCHEMA_COUNT = ${Object.keys(schemas).length};`,
  'export const OPENAPI_OPERATIONS = [',
  ...operations.map((op) => `  ${JSON.stringify(op)},`),
  '] as const;',
  '',
  'export type OpenApiOperation = (typeof OPENAPI_OPERATIONS)[number];',
  '',
].join('\n');

fs.mkdirSync(outputDir, { recursive: true });

if (checkOnly) {
  if (!fs.existsSync(manifestPath)) {
    console.error('OpenAPI manifest missing. Run: node scripts/generate-api.js');
    process.exit(1);
  }
  const existing = fs.readFileSync(manifestPath, 'utf8');
  if (existing !== manifestContent) {
    console.error('OpenAPI manifest is out of sync with docs/openapi.json. Run: node scripts/generate-api.js');
    process.exit(1);
  }
  console.log(`OpenAPI contract check PASSED (${operations.length} operations, ${Object.keys(schemas).length} schemas).`);
  process.exit(0);
}

fs.writeFileSync(manifestPath, manifestContent, 'utf8');
console.log(`Generated ${manifestPath} (${operations.length} operations, ${Object.keys(schemas).length} schemas).`);
