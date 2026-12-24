// Finds the Flowform tools: those of the repository when this skill sits inside it, otherwise the copy that was packed with the skill.
const fs = require('fs'), path = require('path');
const here = path.join(__dirname, '..'), repo = path.join(here, '..', '..', '..');
const TOOLS = [path.join(repo, 'tools'), path.join(here, 'tools')].find(d => fs.existsSync(path.join(d, 'cli.js')) && fs.existsSync(path.join(d, 'flowform.js')));
if (!TOOLS) {
  console.error('The Flowform tools are missing from this skill. Install it again: see docs/quickstart.md in the flowform repository.');
  process.exit(2);
}
const library = () => { try { return JSON.parse(fs.readFileSync(path.join(here, 'library.json'), 'utf8')); } catch { return []; } };
module.exports = { TOOLS, library, tool: name => require(path.join(TOOLS, name)) };
