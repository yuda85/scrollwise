// GitHub Pages has no rewrite rules. It serves 404.html for unknown paths, so a copy of the app there makes deep links work.
import { copyFile } from 'node:fs/promises';

await copyFile('dist/scrollwise/browser/index.html', 'dist/scrollwise/browser/404.html');
