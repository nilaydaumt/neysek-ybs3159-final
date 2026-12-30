import { build } from 'vite';
import fs from 'node:fs';
const dir = 'dist-offline';
await build({
  base: './',
  build: {
    outDir: dir,
    assetsInlineLimit: 9999999,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const asset = (ext) =>
  fs.readFileSync(dir + '/assets/' + fs.readdirSync(dir + '/assets').find((n) => n.endsWith(ext)), 'utf8');
const html = fs
  .readFileSync(dir + '/index.html', 'utf8')
  .replace(/<script .*?<\/script>/, () => '<script type="module">' + asset('.js') + '</script>')
  .replace(/<link rel="stylesheet".*?>/, () => '<style>' + asset('.css') + '</style>');
fs.writeFileSync(dir + '/NEYSEK_CRM_Final_Enterprise_Tested.html', html);
