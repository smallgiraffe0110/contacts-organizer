// Creates the lists in Contacts and adds the people picked on the review page.
// Safe to re-run: an existing list is reused and people already in it are skipped. Never removes anyone.
// Usage: osascript -l JavaScript scripts/apply-lists.js <decisions.json> <review.json> [--dry-run]
ObjC.import('Foundation');

function readJson(path) {
  const text = $.NSString.stringWithContentsOfFileEncodingError(path, $.NSUTF8StringEncoding, null);
  if (text.isNil()) throw new Error(`cannot read ${path}`);
  return JSON.parse(ObjC.unwrap(text));
}

function run(argv) {
  const dryRun = argv.includes('--dry-run');
  const decisions = readJson(argv[0]);
  const tiers = readJson(argv[1]).tiers;
  const picks = decisions.picks || decisions.atx || {};
  const app = Application('Contacts');
  const known = new Set(app.people.id());
  const report = [];

  for (const tier of tiers) {
    const wanted = Object.keys(picks).filter((id) => picks[id] === tier.key);
    const missing = wanted.filter((id) => !known.has(id));
    let group = app.groups.whose({ name: tier.list });
    const exists = group.length > 0;
    const already = new Set(exists ? group[0].people.id() : []);
    const toAdd = wanted.filter((id) => known.has(id) && !already.has(id));
    if (!dryRun && toAdd.length) {
      if (!exists) {
        app.groups.push(app.Group({ name: tier.list }));
        app.save();
        group = app.groups.whose({ name: tier.list });
      }
      for (const id of toAdd) app.add(app.people.byId(id), { to: group[0] });
      app.save();
    }
    const inList = dryRun ? already.size : (app.groups.whose({ name: tier.list }).length ? app.groups.whose({ name: tier.list })[0].people.length : 0);
    report.push(`${tier.list}: picked ${wanted.length}, already in ${wanted.length - toAdd.length - missing.length}, ${dryRun ? 'would add' : 'added'} ${toAdd.length}, card no longer exists ${missing.length}, list now has ${inList}`);
  }
  return report.join('\n');
}
