import { buildAll } from './build.mjs';

export default async function globalSetup() {
  await buildAll();
}
