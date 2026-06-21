const fs = require('fs');
const path = 'c:/Users/User/OneDrive - SRM Institute of Science & Technology/Desktop/secure-chat/client/src/styles/global.css';
let css = fs.readFileSync(path, 'utf8');

if (!css.includes('fonts.googleapis.com')) {
  css = '@import url("https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap");\n' + css;
}

// Background body
css = css.replace(/body\s*{[^}]+}/, (match) => {
  return match.replace(/background:\s*var\(--color-bg-primary\);/, 'background: #0A0A0A;');
});

// Font family
css = css.replace(/font-family:([^;]+);/g, (match, p1) => {
  if (p1.includes('Inter')) return match;
  if (p1.includes('inherit')) return match;
  return "font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;";
});

// Remove purple colors
css = css.replace(/#7c3aed/gi, 'var(--color-white)');
css = css.replace(/#8b5cf6/gi, 'var(--color-text-primary)');
css = css.replace(/#6d28d9/gi, 'var(--color-text-secondary)');
css = css.replace(/rgba?\(\s*124\s*,\s*58\s*,\s*237[^)]*\)/gi, 'var(--color-bg-secondary)');
css = css.replace(/rgba?\(\s*139\s*,\s*92\s*,\s*246[^)]*\)/gi, 'var(--color-bg-tertiary)');
css = css.replace(/rgba?\(\s*170\s*,\s*59\s*,\s*255[^)]*\)/gi, 'var(--color-bg-secondary)');
css = css.replace(/--sc-accent:[^;]+;/gi, '--sc-accent: var(--color-white);');

// Remove glass effects
css = css.replace(/backdrop-filter:[^;]+;/gi, '');
css = css.replace(/-webkit-backdrop-filter:[^;]+;/gi, '');

// Remove gradients
css = css.replace(/background:\s*linear-gradient\([^;]+;/gi, 'background: var(--color-bg-secondary);');

// Text color body
css = css.replace(/color:\s*var\(--color-text-primary\);/g, 'color: #F5F5F5;');

fs.writeFileSync(path, css);
console.log('Done');
