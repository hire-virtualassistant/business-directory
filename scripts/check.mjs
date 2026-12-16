import {access} from 'node:fs/promises';
for (const f of ['public/index.html','public/style.css','public/app.js','netlify/functions/api.mjs','netlify/functions/seo.mjs','netlify/functions/_shared/lib.mjs','netlify/database/migrations/20261216000000_initial.sql','netlify/database/migrations/20261216000001_workflows.sql']) await access(f);
console.log('HyperPlay build files ready.');
