const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    if (fs.statSync(dirPath).isDirectory()) walkDir(dirPath, callback);
    else callback(dirPath);
  });
}

const apiDir = path.join(process.cwd(), 'app/api');

let filesChanged = 0;

walkDir(apiDir, (filePath) => {
  if (!filePath.endsWith('.ts')) return;
  let content = fs.readFileSync(filePath, 'utf8');
  let originalContent = content;

  // Add import if needed
  if (content.includes('logger.error(') || content.includes('logger.warn(')) {
    if (!content.includes('formatApiError')) {
      // Find logger import and append formatApiError
      content = content.replace(/import \{.*?logger.*?\} from "@\/lib\/logger";/, (match) => {
        if (!match.includes('formatApiError')) {
          return match.replace('logger', 'logger, formatApiError');
        }
        return match;
      });
    }

    // Determine if file uses req or request
    let reqVar = 'undefined';
    if (content.includes('(req: Request') || content.includes('(req: NextRequest')) reqVar = 'req';
    else if (content.includes('(request: Request') || content.includes('(request: NextRequest')) reqVar = 'request';
    else if (content.match(/\(req(:|\)|\,)/)) reqVar = 'req';
    else if (content.match(/\(request(:|\)|\,)/)) reqVar = 'request';

    // Replace logger.error({ err }, "...") or logger.error({ error }, "...")
    content = content.replace(/logger\.error\(\s*\{\s*(error|err)\s*\}\s*,\s*("[^"]+")\s*\)/g, (match, errName, msg) => {
      return `logger.error(formatApiError(${reqVar}, ${errName}), ${msg})`;
    });
    
    // Match logger.error({ error, }, "...")
    content = content.replace(/logger\.error\(\s*\{\s*(error|err)\s*,\s*\}\s*,\s*("[^"]+")\s*\)/g, (match, errName, msg) => {
      return `logger.error(formatApiError(${reqVar}, ${errName}), ${msg})`;
    });

    // Match logger.error({ err: e }, "...")
    content = content.replace(/logger\.error\(\s*\{\s*(?:error|err)\s*:\s*([a-zA-Z0-9_]+)\s*\}\s*,\s*("[^"]+")\s*\)/g, (match, errName, msg) => {
      return `logger.error(formatApiError(${reqVar}, ${errName}), ${msg})`;
    });

    // Match multiline logger.error({\n error \n}, "...")
    content = content.replace(/logger\.error\(\s*\{\s*\r?\n\s*(error|err)\s*,?\s*\r?\n\s*\}\s*,\s*("[^"]+")\s*\)/g, (match, errName, msg) => {
      return `logger.error(formatApiError(${reqVar}, ${errName}), ${msg})`;
    });
  }

  if (content !== originalContent) {
    fs.writeFileSync(filePath, content);
    filesChanged++;
    console.log('Updated', filePath);
  }
});

console.log('Total files updated:', filesChanged);
