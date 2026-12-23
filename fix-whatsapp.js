const fs = require('fs');
const path = require('path');

const clientDir = 'X:\\opencode-workspace\\projects\\builderco-web\\client';

// Find all .tsx files
const tsxFiles = [];
function walkDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(fullPath);
    } else if (entry.name.endsWith('.tsx')) {
      tsxFiles.push(fullPath);
    }
  }
}
walkDir(clientDir);

// Pattern to match wa.me href in href={`...`}
const pattern = /href={`https:\/\/wa\.me\/91[^`]+?`}/g;

let totalReplaced = 0;
for (const file of tsxFiles) {
  try {
    let content = fs.readFileSync(file, 'utf8');
    const matches = content.match(/href={`https:\/\/wa\.me\/91[^`]+?`}/g) || [];
    if (matches.length > 0) {
      // Replace each match with the whatsappProfile function call
      let newContent = content;
      for (const match of matches) {
        // Extract the phone expression
        const phoneMatch = match.match(/\\$\{([^}]+)\\}/);
        if (phoneMatch) {
          const phoneVar = phoneMatch[1];
          // Build replacement
          const replacement = `onClick={(e) => { e.preventDefault(); const waHref = whatsappProfile(${phoneVar}, \\`Hi, I found you on Builderco. Are you available for ${phoneVar.includes('agency') ? 'agency' : phoneVar.includes('worker') ? 'worker' : 'supplier'}?\\` ); if (waHref) window.open(waHref, "_blank", "noopener,noreferrer"); else { const notice = showDummyProfileNotice(${phoneVar}); if (notice) alert(notice); } }}`;
          newContent = newContent.replace(match, replacement);
        }
      }
      if (newContent !== content) {
        fs.writeFileSync(file, newContent, 'utf8');
        totalReplaced++;
        console.log(`Replaced wa.me links in ${path.relative(clientDir, file)}`);
      }
    }
  } catch (e) {
    console.error(`Error processing ${file}:`, e.message);
  }
}

console.log(`\nTotal files modified: ${totalReplaced}`);
console.log('Done!');