// Finds the Flowform tools: those of the repository when this skill sits inside it, otherwise the copy that was packed with the skill.
const fs = require('fs'), path = require('path');
const here = path.join(__dirname, '..'), repo = path.join(here, '..', '..', '..', '..', '..'), shelf = path.join(here, 'library');
const TOOLS = [path.join(repo, 'tools'), path.join(here, 'tools')].find(d => fs.existsSync(path.join(d, 'cli.js')) && fs.existsSync(path.join(d, 'flowform.js')));
if (!TOOLS) {
  console.error('The Flowform tools are missing from this skill. Install it again: see docs/quickstart.md in the flowform repository.');
  process.exit(2);
}
// the example maps: a list of what there is, and one file for each business with the text of its maps
const json = f => JSON.parse(fs.readFileSync(path.join(shelf, f + '.json'), 'utf8')), library = () => { try { return json('index'); } catch { return []; } };
module.exports = { TOOLS, library, example: json, tool: name => require(path.join(TOOLS, name)) };
