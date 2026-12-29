# Contributing

Thanks for looking. This page is everything you need to build Consentio, test it, and open a change that
can be merged without a round trip.

## 🛠️ Build it

**Node 24 or newer.** `.nvmrc` pins it and every workflow runs it. The floor is real, not a preference:
the test harness runs TypeScript through Node's built-in type stripping, which older versions do not have.

```bash
nvm use          # or install Node 24 however you like
npm install
npm run typecheck     # tsc --noEmit
npm run build:js      # the four bundles, into build/
```

**`build:` is yours, `publish:` is the release workflow's.** Nothing named `build:` can reach `dist/`.

| Command | Writes to | For |
|---|---|---|
| `npm run build:js` | `build/` | the four bundles |
| `npm run build:i18n` | `build/i18n/` | the language files people paste |
| `npm run build:gtm` | `build/<name>.tpl` | the tag manager template |
| `npm run build:site` | `website/` | the site, assets and all |
| `npm run watch` | `website/js/` | the bundles, rebuilt as you edit |
| `npm run publish:js` | `dist/` | **the release workflow only.** See below |
| `npm run publish:i18n` | `dist/i18n/` | **the release workflow only** |
| `npm run publish:gtm` | `dist/*.tpl` | **the release workflow only** |
| `npm run publish:site` | `website/_site/`, published settings | **`site.yml` only** |

`build/` is gitignored and mirrors `dist/`, so you can see what a release would ship without writing
`dist/`. Under `website/` the bundles are gitignored too — but `website/data/i18n/` is **committed**, because
those two files are site data the site reads out of the checkout rather than something rebuilt every time.

**So a site build can leave a diff under `website/data/i18n/`, and that diff is normal.** It means you
edited `i18n/*.yaml` and the generated json is owed: commit it alongside the yaml, in the same change. This
is the opposite of a `dist/` diff — see below.

To read the documentation site while you work on it:

```bash
npm run serve         # builds the JavaScript first, then serves on 127.0.0.1:4001
```

It needs Ruby and Jekyll — `bundle install` inside `website/`. It builds the JavaScript first on purpose:
`website/js/` is gitignored, so a fresh clone has none and Jekyll will happily serve a site whose loader
is a 404.

## 🧪 Test it

**Two commands, and a change has to pass both.**

```bash
npm test              # everything, on jsdom
npm run test:plain    # the cookie, saved-state and Google-signal tests again, with no jsdom at all
```

The second one is not a duplicate. Those tests need no page, and the second run is what keeps it that
way — they once acquired a DOM by accident through a shared helper and died without one for no reason. A
test that needs no page imports from `test/basics.mts`, never from `test/helpers.mts`, and is named
`*.plain.test.mts` — the second command globs that name, so there is no list to remember.

**A test marked `todo` does not fail the run.** That is correct. It describes behaviour the code does not
have yet, and deleting the flag is how a fix proves itself; there are none at the moment. Do not delete a
`todo` flag without making its test pass. [`test/README.md`](test/README.md) explains the layout and why
the files are so small.

## 🚫 Never commit dist/

**`dist/` is the shipped product, not build output that happens to be checked in.** A CDN serves those
exact bytes out of the git tag, so whatever is in there is what every site running Consentio gets.

**Only the release workflow writes it.** A pull request must never contain a `dist/` change of your own, and
CI fails any commit that touched `dist/` and was not the release. No `build:` or `site:` script can reach it.

**`dist/` is expected to differ from what your source builds**, and that is not a fault. It is only
rewritten by a release, so between one release and the next a dependency bump moves the bundle and leaves
`dist/` behind. CI used to check that they matched and that check was removed, because it failed whenever
the process was working correctly.

If you find a `dist/` diff in your working tree, that is a finding, not tidying. Leave it and say so in
the pull request.

## 🍪 Changing the cookie moves two things

The consent cookie is a contract with **two independent implementations**: `src/lib/consent-store.ts`, and
the sandboxed reader in `gtm/consentio-tag/src/sandbox.js`, which cannot import anything. Change the
cookie's name, its version field or its JSON shape in one and you have to change the other by hand.

Nothing fails loudly when they disagree — a returning visitor is simply asked again, or the two install
routes report different signals for the same person. [`gtm/contract.fixture.json`](gtm/contract.fixture.json)
holds worked values that both sides answer to, and a test fails when the template drifts from it. If you
touch the cookie, update the fixture in the same change.

## 📖 House style

- **Plain, short language** in code, comments and documentation. Cut any word that does not change the
  meaning. No sales register.
- **A comment carries the one thing that is not obvious from the line below it.** If a reader of that line
  would already know it, cut the comment.
- **Every section heading in a public markdown file opens with one emoji** — this page, `README.md`, the
  site, the template READMEs. Reuse an icon that already means that thing rather than inventing one.
- **Tabs, and a final newline.** `.editorconfig` has the rest.

## ✅ Before you open a pull request

- `npm run typecheck`, `npm test` and `npm run test:plain` all pass.
- `git status --porcelain dist/` is empty.
- No new runtime dependency. The shipped bundle has none and that is a feature.
- The version in `package.json` is untouched. Releases bump it, contributors do not.
- Add a line to the `Unreleased` section of [`CHANGELOG.md`](CHANGELOG.md) if the change is user-visible.
- Say what you checked by hand, if anything. A check nobody ran is reported as not run, never as passed.

**Open an issue first for anything large.** A change to the cookie, to the consent categories or to a
template costs more than it looks like from here — a template is imported by hand into every container that
uses it, so a change only reaches those people when each of them re-imports it.

## 🚀 Releasing

For the maintainer. Nothing is published until the last step, and that step cannot be undone.

1. On a branch named `release/<version>`: rename `## [Unreleased]` in `CHANGELOG.md` to the version, open a
   fresh empty one above it, set the same version in `package.json`, and push. Neither workflow accepts another
   name.
2. Run the **Release** workflow on that branch. It tests, builds `dist/` and commits it there.
3. Open the pull request. If the branch changes after this, run the workflow again: `Gate` stays red until
   `dist/` matches.
4. Merge it with a **merge commit**. A squash or a rebase rewrites the release commit, and CI then reads its
   `dist/` as written by hand. The **Publish** workflow tags the merge and creates the release.

**If the pull request was already open when the workflow ran**, its checks may wait for *Approve workflows to
run*.

## 📄 Licence

By contributing you agree your work is licensed under [Apache-2.0](LICENSE), the same as the rest.
