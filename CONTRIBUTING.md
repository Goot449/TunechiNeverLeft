# Contributing

Thanks for helping keep the journey accurate. There are two main ways to contribute.

## Suggest the next song

Use the [song suggestion form](https://github.com/Goot449/TunechiNeverLeft/issues/new?template=suggest-song.yml).

- Search existing suggestions first to avoid duplicates.
- One song per suggestion, so votes stay clear.
- Vote by adding a 👍 reaction to a suggestion issue. The website leaderboard ranks suggestions by those reactions.
- A suggestion is a request for a future series post; it does not add the song to the track list until Josh actually posts it.

## Submit a correction as a pull request

The track list lives in [`data/tracks.csv`](data/tracks.csv). Corrections include:

- Fixing a title, artist credit, or post date.
- Replacing a wrong or dead Apple Music/YouTube link.
- Filling a blank link with a verified official upload.
- Fixing or filling the `album` (album/mixtape) for a track, formatted as `Project Name (Year)`; leave it blank if the track isn't on a release.
- Adding a series post that is missing from the list.

### How to open the PR

1. Fork the repo, or use GitHub's web editor on `data/tracks.csv` and let it create a branch for you.
2. Make the smallest change that fixes the issue.
3. Keep the header row and column order exactly as they are.
4. Keep `position` values sequential with no gaps or duplicates. If you insert a missing track in the middle, renumber the following rows. `series_number` is the number Josh shows on screen: it matches `position` through 46, the bonus "Damn I'm Cold" entry is 46.5, and every later track is `position − 1`. New tracks at the end get the previous track's `series_number` + 1.
5. Use `YYYY-MM-DD` dates.
6. Only add Apple Music/YouTube links you have verified open the exact song. Prefer official artist, label, VEVO, or “- Topic” uploads on YouTube. Leave the field blank rather than guessing.
7. In the pull request description, explain what changed and link your evidence: the Instagram reel, the official upload, or another reliable source.
8. Open the pull request. Maintainers run `python3 scripts/validate_tracks.py` to check the CSV structure, ordering, duplicate reels/links, and URL formats before merging. If you can run it locally first, even better.

### What not to change in a correction PR

- Don't reorder the series unless you have evidence the current order is wrong.
- Don't add suggested-but-not-posted songs to `data/tracks.csv`; those belong in suggestion issues.
- Don't reformat the whole file. Small, reviewable diffs merge fastest.

## Report a correction without a PR

If you don't want to edit the CSV, open a [correction report](https://github.com/Goot449/TunechiNeverLeft/issues/new?template=correction.yml) with the track number, what's wrong, and evidence for the fix.
