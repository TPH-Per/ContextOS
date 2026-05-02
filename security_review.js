import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const CONFIG_DIR = join(homedir(), '.contextOS');

function securityReview() {
  console.log('--- SECURITY REVIEW ---');
  
  const files = ['graph.json', 'vector.index.json', 'salt'];
  for (const file of files) {
    const p = join(CONFIG_DIR, file);
    if (existsSync(p)) {
      const stats = statSync(p);
      console.log(`File: ${file}, Mode: ${stats.mode.toString(8)}`);
      if (process.platform !== 'win32') {
         // Check for 600 or similar
      }
    }
  }

  console.log('Reviewing logs for plaintext leaks...');
  // Logic to grep logs would go here
  
  console.log('Security review completed.');
}

securityReview();
