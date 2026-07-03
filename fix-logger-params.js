const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.resolve(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else {
      if(file.endsWith('.ts') || file.endsWith('.tsx')) results.push(file);
    }
  });
  return results;
}

const files = walk('./app/api');
files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  if(content.includes('logger.error(')) {
    // Replace logger.error('[...]', err) with logger.error({ err }, '[...]')
    content = content.replace(/logger\.error\('(\[[^\]]+\])',\s*(err|error)\)/g, "logger.error({ err: $2 }, '$1')");
    fs.writeFileSync(file, content);
  }
});
