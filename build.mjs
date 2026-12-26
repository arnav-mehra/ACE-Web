import { build, context } from 'esbuild';
import { access, copyFile } from 'node:fs/promises';

// The checked-in engine is ready to serve. Rebuild it with npm run build:engine.
for (const name of ['ace', 'ace-v1', 'ace-v2', 'ace-v3']) {
    await Promise.all(['mjs', 'wasm'].map(ext => access('dist/' + name + '.' + ext)));
}
await copyFile('index.html', 'dist/index.html');
const options = {
    entryPoints: { main: 'index.js', worker: 'src/worker.js' },
    external: ['./ace.mjs'],
    outdir: 'dist',
    loader: { '.js': 'jsx' },
    bundle: true,
    format: 'esm',
    minify: true,
    target: 'es2022',
    define: { 'process.env.NODE_ENV': '"production"' },
};
if (process.argv.includes('--serve')) {
    const app = await context(options);
    await app.watch();
    const { port } = await app.serve({ servedir: 'dist', host: '127.0.0.1', port: 8080 });
    console.log('ACE V4 running at http://127.0.0.1:' + port);
} else {
    await build(options);
}
