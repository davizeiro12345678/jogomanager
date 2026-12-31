import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

test("offscreen Home sections skip style/layout work without hiding SSR destinations", () => {
  const styles = source("src/components/home/home-content.css");
  const home = source("src/components/home/FootballHome.tsx");
  assert.match(styles, /\.home-body\s*>\s*\.home-section\s*\{[^}]*content-visibility:\s*auto;/s);
  assert.match(
    styles,
    /\.home-body\s*>\s*\.home-first-season\s*\{[^}]*content-visibility:\s*auto;/s,
  );
  assert.match(styles, /contain-intrinsic-(?:block-)?size:\s*auto\s+\d+px;/);
  assert.match(home, /<section id="modos"/);
  assert.match(home, /<DeferredTacticalPreview words=\{words\.board\} \/>/);
  assert.doesNotMatch(
    source("src/components/home/home-first-paint.css"),
    /\.home-hero\s*\{[^}]*content-visibility:\s*auto/s,
  );
});

test("local navigation state does not cause the full SSR Home to re-render", () => {
  const home = source("src/components/home/FootballHome.tsx");
  assert.match(home, /function HomeNav\(/);
  assert.match(home, /function HomeSystems\(/);
  assert.match(home, /function HomeNav\([\s\S]*?const \[menu, setMenu\] = useState\(false\)/);
  assert.match(home, /function HomeSystems\([\s\S]*?const \[system, setSystem\] = useState\(0\)/);
  const parent = home.split("export function FootballHome()")[1] ?? "";
  assert.match(parent, /<HomeNav\s+hasCareer=\{Boolean\(resume\)\}/);
  assert.match(parent, /<HomeSystems\s*\/>/);
  assert.doesNotMatch(parent, /const \[menu, setMenu\]|const \[system, setSystem\]/);
});
