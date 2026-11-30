/**
 * Push to GitHub without needing Git CLI installed on the system.
 * Usage:
 *   node push_to_github.js <YOUR_GITHUB_PERSONAL_ACCESS_TOKEN>
 * Or with standard Git if installed:
 *   git push -u origin main
 */
const fs = require('fs');
const path = require('path');

async function main() {
  const token = process.argv[2] || process.env.GITHUB_TOKEN;

  if (!token) {
    console.log('------------------------------------------------------------');
    console.log('Ma Bishalaxmi ERP - GitHub One-Click Push Tool');
    console.log('------------------------------------------------------------');
    console.log('Usage:');
    console.log('  node push_to_github.js <YOUR_GITHUB_TOKEN>');
    console.log('\nOr if you have Git installed in your terminal:');
    console.log('  git push -u origin main');
    console.log('------------------------------------------------------------');
    return;
  }

  try {
    let git, http;
    try {
      git = require('isomorphic-git');
      http = require('isomorphic-git/http/node');
    } catch (e) {
      // Look in scratch or global
      const scratchDir = 'C:/Users/Subham/.gemini/antigravity/brain/92399950-e711-4a87-b6da-78c60aa7f8e4/scratch/node_modules';
      git = require(path.join(scratchDir, 'isomorphic-git'));
      http = require(path.join(scratchDir, 'isomorphic-git/http/node'));
    }

    console.log('Pushing main branch to https://github.com/subhamgiri5233/ma-bishalaxmi-erp.git ...');
    const res = await git.push({
      fs,
      http,
      dir: __dirname,
      remote: 'origin',
      ref: 'main',
      onAuth: () => ({ username: token })
    });
    console.log('Success! Pushed to GitHub repository:');
    console.log('https://github.com/subhamgiri5233/ma-bishalaxmi-erp');
  } catch (err) {
    console.error('Push failed:', err.message);
  }
}

main();
