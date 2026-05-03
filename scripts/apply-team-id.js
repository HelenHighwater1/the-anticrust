#!/usr/bin/env node
// Patches DEVELOPMENT_TEAM in ios/ovenapp.xcodeproj/project.pbxproj using the
// value from the gitignored ios/Config.local.xcconfig. Run once per machine
// after cloning, and again after `npx expo prebuild --clean` regenerates ios/.
//
// The committed pbxproj has DEVELOPMENT_TEAM = "" so no team ID is checked in.
// After running this, do NOT commit the modified pbxproj.

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.join(__dirname, '..');
const XCCONFIG_PATH = path.join(REPO_ROOT, 'ios', 'Config.local.xcconfig');
const PBXPROJ_PATH = path.join(
  REPO_ROOT,
  'ios',
  'ovenapp.xcodeproj',
  'project.pbxproj'
);

function fail(msg) {
  console.error(`apply-team-id: ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(XCCONFIG_PATH)) {
  fail(
    `Missing ios/Config.local.xcconfig.\n` +
      `  Copy ios/Config.local.xcconfig.example to ios/Config.local.xcconfig\n` +
      `  and fill in your Apple Developer Team ID, then re-run this script.`
  );
}

const xcconfig = fs.readFileSync(XCCONFIG_PATH, 'utf8');
const match = xcconfig.match(/^\s*DEVELOPMENT_TEAM\s*=\s*(\S+)\s*$/m);
if (!match) {
  fail(`Could not find a "DEVELOPMENT_TEAM = <id>" line in ${XCCONFIG_PATH}.`);
}
const teamId = match[1];

if (teamId === 'YOUR_APPLE_TEAM_ID') {
  fail(
    `DEVELOPMENT_TEAM is still the placeholder in ios/Config.local.xcconfig.\n` +
      `  Edit that file and replace YOUR_APPLE_TEAM_ID with your real team ID.`
  );
}
if (!/^[A-Z0-9]{10}$/.test(teamId)) {
  fail(
    `DEVELOPMENT_TEAM value "${teamId}" doesn't look like an Apple Team ID\n` +
      `  (should be 10 uppercase alphanumeric characters).`
  );
}

if (!fs.existsSync(PBXPROJ_PATH)) {
  fail(`Missing ${PBXPROJ_PATH}. Run \`npx expo prebuild\` first.`);
}

const pbxproj = fs.readFileSync(PBXPROJ_PATH, 'utf8');
const teamLineRegex = /DEVELOPMENT_TEAM = ("(?:[^"\\]|\\.)*"|[A-Z0-9]+);/g;
const matches = pbxproj.match(teamLineRegex);
if (!matches || matches.length === 0) {
  fail(
    `No DEVELOPMENT_TEAM lines found in project.pbxproj.\n` +
      `  Expected the committed value DEVELOPMENT_TEAM = ""; — has the pbxproj\n` +
      `  been edited or regenerated?`
  );
}

const patched = pbxproj.replace(teamLineRegex, `DEVELOPMENT_TEAM = ${teamId};`);
if (patched === pbxproj) {
  console.log(
    `apply-team-id: DEVELOPMENT_TEAM already set to ${teamId} in project.pbxproj — nothing to do.`
  );
  process.exit(0);
}

fs.writeFileSync(PBXPROJ_PATH, patched);
console.log(
  `apply-team-id: patched ${matches.length} DEVELOPMENT_TEAM line${matches.length === 1 ? '' : 's'} in project.pbxproj to ${teamId}.`
);
console.log(
  `  Reminder: do NOT commit ios/ovenapp.xcodeproj/project.pbxproj with the team ID filled in.`
);
console.log(
  `  Use \`git checkout -- ios/ovenapp.xcodeproj/project.pbxproj\` to revert before committing.`
);
