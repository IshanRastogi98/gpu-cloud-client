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
  if(content.includes('console.error(')) {
    if(!content.includes('import { logger }')) {
      content = "import { logger } from '@/lib/logger'\n" + content;
    }
    content = content.replace(/console\.error\(/g, 'logger.error(');
    fs.writeFileSync(file, content);
  }
});

const compFiles = walk('./components');
compFiles.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  if(content.includes('console.error(')) {
    if(!content.includes('import { logger }')) {
      content = "import { logger } from '@/lib/logger'\n" + content;
    }
    content = content.replace(/console\.error\(/g, 'logger.error(');
    fs.writeFileSync(file, content);
  }
});
