# First Love web preview deployment

This directory deploys the Expo web export as a portrait mobile-browser
preview at `http://45.13.237.226/`. It does not create or run an Android APK.

## Safety properties

- SSH key authentication only; password and keyboard-interactive login are
  explicitly disabled by the helper.
- A dedicated, non-default Nginx vhost matches only `45.13.237.226`.
- Existing Nginx syntax is checked before changes.
- An existing config is accepted only when it has this project's management
  marker and the exact expected SHA-256. It is never overwritten.
- Another enabled vhost claiming the same IP causes a hard stop.
- A populated `/var/www/first-love-preview` without the management marker causes
  a hard stop.
- Releases live under `releases/<timestamp>-<content-hash>` and `current` is
  replaced atomically only after `nginx -t` succeeds.
- Failed activation restores the prior `current` symlink and removes only files
  created by the failed attempt.

## Prerequisites

The server must already have Nginx with the Debian/Ubuntu
`sites-available`/`sites-enabled` layout. The supplied public SSH key must be in
root's `authorized_keys`, and the server host key must already be verified in
the local OpenSSH `known_hosts` file. Never put a password in a command, script,
or repo.

From the project root, after producing `dist-web-final`:

```powershell
.\scripts\deploy-web-preview.ps1 -IdentityFile C:\secure\first-love-ed25519
```

For a one-off password deployment, run the interactive helper instead:

```powershell
.\scripts\deploy-web-preview-password.ps1
```

It invokes the system OpenSSH client and asks for the password in its own
terminal. The password is not accepted as an argument and is not written to a
file, environment variable, command log, or SSH configuration. Because upload
and remote installation are separate SSH connections, the prompt appears
twice.

The script retains all older versioned releases for manual rollback. It does
not delete unrelated files or old releases.
