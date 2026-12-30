// Testlerde görsel/font içe aktarımlarını dosya yolu dizgesine çevirir (Node bu uzantıları tanımaz).
const EXT = /\.(webp|jpe?g|png|woff2?)$/i;
export async function load(url, context, next) {
  if (EXT.test(url)) return { format: 'module', source: `export default ${JSON.stringify(url)};`, shortCircuit: true };
  return next(url, context);
}
