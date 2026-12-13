#!/bin/zsh
# Read-only snapshot of Mac Contacts into data/contacts/<property>.json.
# One Apple event per property (per-person loops take minutes; bulk vcard export errors with -1741).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data/contacts
chmod go-rwx data data/contacts

for prop in id name firstName lastName organization jobTitle note birthDate creationDate \
  "emails.value" "phones.value" "addresses.city"; do
  osascript -l JavaScript -e "JSON.stringify(Application('Contacts').people.$prop())" > "data/contacts/$prop.json"
done
osascript -l JavaScript -e "const g = Application('Contacts').groups; JSON.stringify(g.name().map((n, i) => ({ name: n, members: g[i].people.id() })))" > data/contacts/groups.json
echo "exported $(node -e 'console.log(JSON.parse(require("fs").readFileSync("data/contacts/id.json","utf8")).length)') contacts"
