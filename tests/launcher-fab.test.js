import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Regression guard for the missing "+" (upload FAB) in the shipped AppImage.
//
// Root cause: `body { overflow-x: hidden }` turns body into a scroll
// container in WebKitGTK, and a `position: fixed` FAB nested inside .shell
// gets anchored into the document flow at the document bottom — below the
// fold, so the button never shows up on the Library view. `overflow-x:
// clip` does not create a scroll container and fixed positioning stays
// relative to the viewport. Keeping the FAB as a direct <body> child makes
// the placement robust regardless of ancestor scroll containers.

const ROOT = new URL('../', import.meta.url);
const UI = 'launcher/crates/launcher-tauri/ui/';

function readUi(rel) {
  return readFileSync(new URL(rel, ROOT + UI), 'utf8');
}

test('launcher body must not use overflow-x: hidden (breaks fixed FAB in WebKitGTK)', () => {
  const css = readUi('css/launcher.css');
  const bodyRules = [...css.matchAll(/(?:^|,)\s*body \{[^}]*\}/gm)].map((m) => m[0]);
  assert.ok(bodyRules.length > 0, 'a body rule must exist in launcher.css');
  for (const rule of bodyRules) {
    assert.doesNotMatch(rule, /overflow-x:\s*hidden/, 'body overflow-x must be clip, not hidden');
  }
  assert.ok(
    bodyRules.some((rule) => /overflow-x:\s*clip/.test(rule)),
    'some body rule must set overflow-x: clip',
  );
});

test('upload FAB is a direct <body> child, outside .shell', () => {
  const html = readUi('index.html');
  const shellClose = html.indexOf('</main>');
  assert.ok(shellClose !== -1, 'main#view must exist');
  // The FAB must appear after the .shell closing tag, not inside the shell.
  const fabIdx = html.indexOf('id="fab-upload"');
  assert.ok(fabIdx !== -1, '#fab-upload must exist in index.html');
  const shellEnd = html.indexOf('</div>', shellClose);
  assert.ok(shellEnd !== -1, '.shell closing tag must exist');
  assert.ok(fabIdx > shellEnd, '#fab-upload must be outside .shell (after its closing tag)');
  assert.match(html, /<button[^>]*class="fab-upload"[^>]*hidden/, 'FAB must start hidden until signed-in library syncs visibility');
});

test('upload FAB stays position:fixed and is wired by syncFabVisibility', () => {
  const css = readUi('css/launcher.css');
  const fabRule = /^\.fab-upload \{[^}]*\}/m.exec(css);
  assert.ok(fabRule, '.fab-upload rule must exist');
  assert.match(fabRule[0], /position:\s*fixed/, '.fab-upload must be position:fixed');
  const js = readUi('js/app.js');
  assert.match(js, /fabUploadEl\.hidden = !\(state\.view === 'library' && signedIn\)/, 'syncFabVisibility must gate the FAB on library + signed-in');
  assert.match(js, /renderLibraryView\(\) \{[\s\S]*?renderLibraryGrid\(\);\s*\/\/ Re-sync[\s\S]*?syncFabVisibility\(\);/, 'renderLibraryView must re-sync FAB visibility after rendering');
});
