const fs = require('fs');
const path = require('path');
const root = 'C:\\Users\\USER\\Desktop\\IB-Connect-Rebuild-Fixed-v2\\frontend';
const homePath = path.join(root, 'index.html');
const pagesPath = path.join(root, 'pages');
const home = fs.readFileSync(homePath, 'utf8');
const match = home.match(/<footer id="site-footer"[\s\S]*?<\/footer>/i);
if (!match) throw new Error('Homepage footer not found.');
const homepageFooter = match[0];
let updated = [];
for (const name of fs.readdirSync(pagesPath).filter(n => n.endsWith('.html'))) {
  const file = path.join(pagesPath, name);
  let html = fs.readFileSync(file, 'utf8');
  let pageFooter = homepageFooter
    .replace(/href="index\.html"/g, 'href="../index.html"')
    .replace(/href="pages\//g, 'href="../pages/')
    .replace(/href="#categories"/g, 'href="../index.html#categories"')
    .replace(/href="#why-choose-us"/g, 'href="../index.html#why-choose-us"');
  if (/<footer\b[\s\S]*?<\/footer>/i.test(html)) {
    html = html.replace(/<footer\b[\s\S]*?<\/footer>/i, pageFooter);
  } else if (/<\/main>/i.test(html)) {
    html = html.replace(/<\/main>/i, '</main>\n' + pageFooter);
  } else {
    html = html.replace(/<\/body>/i, pageFooter + '\n</body>');
  }
  fs.writeFileSync(file, html);
  updated.push(name);
}
console.log('Copied the exact homepage footer to ' + updated.length + ' pages: ' + updated.join(', '));