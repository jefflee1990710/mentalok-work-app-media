/** @module workmedia/assets — local icon and complete dependency notices. */
import {readFileSync,writeFileSync} from 'node:fs';
// Vite copies the approved artwork from public/icon.png.
const modules=['react','react-dom','scheduler','@vidstack/react','media-captions','@floating-ui/dom','@floating-ui/core','@floating-ui/utils'];
const notices=modules.map(name=>{
  const root=`node_modules/${name}/`;
  const {version}=JSON.parse(readFileSync(root+'package.json','utf8'));
  return `${name} ${version}\n${readFileSync(root+'LICENSE','utf8')}`;
});
writeFileSync('dist/THIRD-PARTY-LICENSES.txt',notices.join('\n\n'));
