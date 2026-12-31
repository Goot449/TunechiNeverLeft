# Tunechi Never Left

A fan-made, listen-in-order index of [@justjoshgreer](https://www.instagram.com/justjoshgreer/)'s Lil Wayne journey series.

**Live site:** https://goot449.github.io/TunechiNeverLeft/

## What the site does

- Lists every track in the order it was posted in the series.
- Links each track to Apple Music and/or YouTube where a confident match exists, plus the original Instagram reel.
- Generates YouTube queue links in parts of up to 50 videos.
- Lets each visitor track their own “heard” progress in their browser, with export/import to move progress between devices.
- Shows song suggestions from GitHub issues, ranked by 👍 votes, with an in-page suggestion form.
- Accepts corrections through an in-page form (each track has a “Fix” button) or as pull requests against [`data/tracks.csv`](data/tracks.csv).

## Suggest or vote on the next song

Use the suggestion form on the site, or open a [song suggestion](https://github.com/Goot449/TunechiNeverLeft/issues/new?template=suggest-song.yml) directly. Vote on an existing suggestion by adding a 👍 reaction to its issue; the site's leaderboard is generated from those reactions. Because GitHub Pages is static (no backend or secrets), the in-page forms open GitHub with everything prefilled for one final click — that keeps posting and voting spam-resistant and one-vote-per-person.

## Correct the track list

See [CONTRIBUTING.md](CONTRIBUTING.md). The short version: edit `data/tracks.csv`, keep the columns and series order intact, include evidence for link changes, and open a pull request. Maintainers validate the CSV with `scripts/validate_tracks.py` before merging.

## Data

`data/tracks.csv` is the source of truth for the site:

| Column | Meaning |
| --- | --- |
| `position` | Internal series order, starting at 1 with no gaps |
| `series_number` | The number Josh shows on screen for the track (see below) |
| `date` | Date the reel was posted (`YYYY-MM-DD`) |
| `title` | Song title |
| `artist` | Credited artist(s) |
| `album` | Album/mixtape the track is from, as `Project Name (Year)`, or blank if it isn't on a release |
| `instagram_url` | Original @justjoshgreer reel |
| `apple_music_url` | Confident Apple Music match, or blank |
| `youtube_url` | Confident YouTube match, or blank |

Blank links are intentional where no confident match has been verified, and a blank `album` means the track isn't on a known release (loose leak, freestyle clip, etc.). Please don't guess to fill a blank.

Track numbers on the site are Josh's on-screen `series_number`, not the internal `position`. They match through #46, then Josh posted a bonus entry, "Damn I'm Cold", as #46.5, so every later track's series number is one less than its position — the list holds one more track than the latest number (e.g. 148 tracks, up to #147).

## Local preview

The site is plain HTML, CSS, and JavaScript with no build step:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

Validate the track data with:

```bash
python3 scripts/validate_tracks.py
```

## Publishing

GitHub Pages publishes the site directly from the root of the `main` branch whenever it changes. In the repository settings, the Pages source should be **Deploy from a branch → `main` → `/ (root)`**.

---

Fan-made project. Not affiliated with Lil Wayne, Young Money, @justjoshgreer, Apple Music, YouTube, or Instagram.
