# Release preparation

This procedure applies to a specific source snapshot and package.
The development manifest retains `private: true` to prevent accidental publication.

## Source and package checks

1. Start from a reviewed source snapshot and lockfile. Exclude credentials, user
   data, model weights, generated binaries and machine-specific configuration.
2. Retain the project license and all required third-party copyright, license,
   provenance and modification notices.
3. Install dependencies in an isolated checkout with
   `pnpm install --frozen-lockfile`. Run `pnpm run build`, `pnpm run check`,
   `pnpm run build:closed-pilot` and `git diff --check`.
4. Confirm `keywords`, `repository`, `homepage` and `bugs` identify this public
   project. Prepare a stable release with the command below. It makes a temporary
   package copy, removes only that copy's `private` guard, sets its version and
   pins its installation examples to that version. The output directory must be
   new and outside the checkout; existing releases are never overwritten.
5. The command verifies the built package and the final archive, then writes
   the `.tgz`, `SHA256SUMS` and `release.json` with its source identity and inventory.
   Extract and inspect the archive; record its filename, size, SHA-256 and file
   inventory. Scan source, package contents and Git metadata for secrets and
   private material.
6. Verify the exact archive in an isolated DSH installation on the target
   platform. Include base and punctuation modes, meeting read/export behavior,
   permission admission, non-silent capture, permission recovery and updates.

```sh
pnpm run pack:release --version 0.1.5 --output /absolute/path/to/new-release-directory
```

The version is an example; choose a previously unpublished stable version.
Keep the archive immutable after qualification. Recompute its checksum to confirm
the reviewed bytes before publishing. The command does not upload to a registry,
create a GitHub Release, or alter any DSH profile. Preview packages still use a
separate reviewed copy with a prerelease version.

Use the toolchain requirements in [development](development.md).
A source/signature check does not establish capture permission or real audio
output. Tests using a fixture do not establish recognition accuracy for other
input conditions. Record the tested host, OS, hardware, model identities and
the scope of each check.

Evidence can apply to a subsequent package only when the relevant bytes,
identities and environment remain unchanged and that correspondence is verified.
Rebuild or requalify changed components. Preserve the tested archive and its
inventory; publication must use those exact bytes.

## Model and Helper distribution

Models are obtained separately from pinned upstream sources. Keep weights out
of Git, npm and GitHub Releases. Model archives require matching compatibility
metadata, checksums and legal material; see [model assets](model-assets.md).

Public source builds produce an ad-hoc signed Helper. Developer ID signing and
notarization are optional distribution choices requiring separate credential,
signature, permission and update verification. Credentials stay outside source
and published artifacts.

## Publication and verification

Obtain maintainer authorization for the exact artifact and registry tag.
Publish from the verified archive with registry authentication and account
requirements satisfied. Stable versions use `latest`; prereleases use `next`.

After upload, verify anonymous metadata and integrity on `https://registry.npmjs.org/`, download and
compare the archive bytes, and install the exact registry version in an isolated
DSH profile. Record any mismatch and stop further distribution until resolved.
Then complete [npmmirror synchronization](#npmmirror-synchronization) for every release.
Repository visibility and GitHub Release assets require their own review.

Use the same verified `.tgz` as a GitHub Release attachment, alongside its
`SHA256SUMS`. Include the tested DSH/Node/platform versions, changes, model
preparation and signing limitations in release notes. Automatic source archives
are separate downloads. After publishing, align the source manifest and both
README installation examples with the new stable version, confirm the release
asset hash, and verify community catalogs map the repository to npm's `latest`.
See [distribution](distribution.md) for user-facing channels.

### npmmirror synchronization

DSH can accept a successful response from a stale mirror without checking npm.
Keep the release marked **mirror verification pending** until all steps pass.

1. Once the public npm archive and tag are verified, request a sync of this
   package only. Set `logId` to the returned ID and inspect the log for the target
   version and tag. An accepted request alone does not establish availability.

   ```sh
   curl -fsS -X PUT -H 'Content-Type: application/json' -d '{}' \
     'https://registry-direct.npmmirror.com/@huliux/dsh-asr-plugin/sync?publish=false&nodeps=true'
   ```

   ```sh
   curl -fsS "https://registry.npmmirror.com/-/package/@huliux/dsh-asr-plugin/syncs/$logId/log"
   ```

2. Set `version` to the verified release version and `archive` to its absolute
   local archive path. Use the target DSH runtime's pnpm to repeat the version
   lookup used by the plugin manager. Check that `versions` includes the release,
   that `dist-tags` matches npm (`latest` for stable, `next` for preview), and
   that the published manifest omits `engines.dsh` and uses `*` for DSH and Cordis peers.

   ```sh
   mirror=https://registry.npmmirror.com/
   name=@huliux/dsh-asr-plugin
   pnpm view "$name" versions time dist-tags --json --registry="$mirror"
   pnpm view "$name@$version" version engines peerDependencies --json --registry="$mirror"
   ```

   If the list is stale, wait for the mirror cache to expire and retry the
   same lookup. A cache-busting URL or a successful exact-version download
   can show the new release before DSH can discover it.

3. Download from the mirror into a fresh temporary directory. Compare the
   SHA-256 with the verified `SHA256SUMS` and require byte-for-byte equality.

   ```sh
   work=$(mktemp -d)
   curl -fsSL "${mirror}${name}/-/dsh-asr-plugin-$version.tgz" -o "$work/mirror.tgz"
   shasum -a 256 "$work/mirror.tgz"
   cmp "$archive" "$work/mirror.tgz"
   ```

4. Verify installation from the mirror on a supported DSH host without a
   compatibility exemption. For stable updates, also upgrade an isolated
   profile containing the previous stable version. Confirm the installed
   version and check that the installer did not fall back to another registry.

   ```sh
   DSH_HOME="$work/home" DSH_AGENTS_HOME="$work/agents" \
     dsh plugin --profile web add --ignore-scripts --save-exact \
     "$name@$version" --registry="$mirror" --store-dir "$work/store"
   node -p "require('$work/home/profiles/web/node_modules/$name/package.json').version"
   ```

Record the sync log URL, observed tag and version, archive hash, DSH version
and installation or upgrade results with the release evidence.
