import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { validate } = require('@forge/manifest');

async function main() {
  const result = await validate(false, 'manifest.yml');

  if (result.errors && result.errors.length > 0) {
    console.error('Manifest validation failed with errors:');
    for (const err of result.errors) {
      console.error('-', JSON.stringify(err, null, 2));
    }
    process.exit(1);
  }

  if (result.warnings && result.warnings.length > 0) {
    console.warn('Manifest warnings:');
    for (const warn of result.warnings) {
      console.warn('-', JSON.stringify(warn, null, 2));
    }
  }

  console.log('Manifest validated successfully against @forge/manifest!');
  console.log('Validated modules:', Object.keys(result.manifestObject?.fileContent?.modules || {}).join(', '));
}

main().catch((err) => {
  console.error('Failed to validate manifest:', err);
  process.exit(1);
});
