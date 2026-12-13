// Writes every card as a vCard into one .vcf (File > Import in Contacts restores it). Read-only on Contacts.
ObjC.import('Foundation');
function run(argv) {
  const app = Application('Contacts');
  const ids = app.people.id();
  const parts = [];
  for (const id of ids) parts.push(app.people.byId(id).vcard());
  $(parts.join('')).writeToFileAtomicallyEncodingError(argv[0], true, $.NSUTF8StringEncoding, null);
  return `${parts.length} cards`;
}
