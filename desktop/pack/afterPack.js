// Linux: Chromium w AppImage nie uruchomi piaskownicy tam, gdzie system blokuje przestrzenie nazw (Ubuntu 24.04).
// Podmieniamy plik wykonywalny na skrypt, który uruchamia grę bez niej. Gra ładuje wyłącznie własny plik z dysku.
const fs = require('node:fs'), path = require('node:path');
exports.default = async ({ electronPlatformName, appOutDir, packager }) => {
  if (electronPlatformName !== 'linux') return;
  const exe = path.join(appOutDir, packager.executableName);
  fs.renameSync(exe, exe + '.bin');
  fs.writeFileSync(exe, '#!/bin/sh\nexec "$(dirname "$(readlink -f "$0")")/' + packager.executableName + '.bin" --no-sandbox "$@"\n', { mode: 0o755 });
};
