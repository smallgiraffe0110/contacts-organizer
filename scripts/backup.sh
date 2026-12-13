#!/bin/zsh
# Full backup of Contacts before any change: every card as one .vcf (restore with File > Import in Contacts)
# plus a copy of the Contacts database folder when macOS allows it.
set -euo pipefail
cd "$(dirname "$0")/.."
dir="data/backups/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$dir"
chmod -R go-rwx data
osascript -l JavaScript scripts/backup-vcards.js "$PWD/$dir/all-contacts.vcf"
cp -R "$HOME/Library/Application Support/AddressBook" "$dir/AddressBook" 2>/dev/null || echo "(database folder copy skipped: no permission; the .vcf is the backup)"
echo "backup: $dir ($(grep -c 'BEGIN:VCARD' "$dir/all-contacts.vcf") cards)"
