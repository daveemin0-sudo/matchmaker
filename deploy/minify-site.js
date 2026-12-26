/* Shrinks the app's own scripts and styles while Vercel deploys the site, so phones on slow data
   download less. The files in the repository stay readable; only the deployed copies change.

     node deploy/minify-site.js            on Vercel (edits its own checkout in place)
     node deploy/minify-site.js <folder>   anywhere else: works on a copy of the site in <folder>

   It can't break a deploy: a file that fails any check is left exactly as it was. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SCRIPTS = ['script.js', 'gist-view.js', 'padi-view.js', 'linkup-view.js', 'firebase-config.js', 'photo-editor.js', 'stickers.js', 'profile-view.js', 'tab-swipe.js', 'swipe-close.js', 'legal-content.js'];

// Buttons in index.html call these by name (onclick="openChat(...)"), so every one must survive.
const globalNames = (code) => [...code.matchAll(/^(?:async )?function ([\w$]+)|^(?:const|let|var|class) ([\w$]+)/gm)].map((m) => m[1] || m[2]);

function minifyFile(esbuild, root, file) {
  const full = path.join(root, file);
  const before = fs.readFileSync(full, 'utf8');
  const isJs = file.endsWith('.js');
  // No "format" on purpose: these are classic scripts sharing one global scope, and without it
  // esbuild keeps every top-level name.
  const { code } = esbuild.transformSync(before, {
    loader: isJs ? 'js' : 'css', minify: true, charset: 'utf8', legalComments: 'none',
    // Never writes syntax newer than Chrome 80 / Safari 13.1. (Naming Safari for the scripts makes
    // esbuild rewrite destructuring for an old Safari bug, which it can't do.)
    target: isJs ? 'chrome80' : ['chrome80', 'safari14'], logLevel: 'silent',
  });
  if (isJs) {
    new vm.Script(code, { filename: file });
    const lost = globalNames(before).filter((n) => !new RegExp(`(^|[^\\w$.])${n.replace(/\$/g, '\\$')}(?![\\w$])`).test(code));
    if (lost.length) throw new Error(`lost global names: ${lost.slice(0, 5).join(', ')}`);
  }
  if (!code.trim() || code.length >= before.length) return { file, before: before.length, after: before.length };
  fs.writeFileSync(full, code);
  return { file, before: before.length, after: code.length };
}

function run(root) {
  let esbuild;
  try { esbuild = require('esbuild'); } catch (e) { console.warn('esbuild is not installed: files are served as they are.'); return []; }
  const css = fs.existsSync(path.join(root, 'css')) ? fs.readdirSync(path.join(root, 'css')).filter((f) => f.endsWith('.css')).map((f) => `css/${f}`) : [];
  return [...SCRIPTS, 'style.css', 'premium.css', ...css].filter((f) => fs.existsSync(path.join(root, f))).map((f) => {
    try {
      const r = minifyFile(esbuild, root, f);
      console.log(`${f}: ${Math.round(r.before / 1024)} KB -> ${Math.round(r.after / 1024)} KB`);
      return r;
    } catch (e) {
      console.warn(`${f}: left as it is (${e.message.split('\n')[0]})`);
      return { file: f, error: e.message };
    }
  });
}

module.exports = { run };

if (require.main === module) {
  const target = process.argv[2];
  if (!target && !process.env.VERCEL) {
    console.error('Give a folder with a copy of the site. Without one this only runs on Vercel, so it never changes your own files.');
    process.exit(1);
  }
  run(target ? path.resolve(target) : path.join(__dirname, '..'));
}
