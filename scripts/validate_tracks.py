#!/usr/bin/env python3
"""Validate data/tracks.csv for Tunechi Never Left.

Checks the structure contributors are most likely to break in a correction PR:
header/columns, sequential positions, Josh's series numbering, ISO dates in
series order, required fields, duplicate Instagram reels, and Apple Music /
YouTube URL shapes.

Numbering: `position` is the internal sequential order (1, 2, 3, …) with no
gaps. `series_number` is the number Josh shows on screen, which matches
position through #46, then has a bonus entry at 46.5 ("Damn I'm Cold"), so
every later track's series_number is position − 1.
"""

import csv
import re
import sys
from datetime import date
from pathlib import Path
from urllib.parse import parse_qs, urlparse

CSV_PATH = Path(__file__).resolve().parent.parent / "data" / "tracks.csv"
EXPECTED_HEADER = [
    "position",
    "series_number",
    "date",
    "title",
    "artist",
    "album",
    "instagram_url",
    "apple_music_url",
    "youtube_url",
]


def youtube_video_id(url: str) -> str | None:
    parsed = urlparse(url)
    host = parsed.hostname or ""
    if host.endswith("youtu.be"):
        return parsed.path.strip("/") or None
    if host.endswith("youtube.com"):
        values = parse_qs(parsed.query).get("v")
        return values[0] if values else None
    return None


def main() -> int:
    errors: list[str] = []

    with CSV_PATH.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames != EXPECTED_HEADER:
            errors.append(
                f"Header must be exactly {EXPECTED_HEADER}, got {reader.fieldnames}"
            )
            rows = []
        else:
            rows = list(reader)

    seen_instagram: dict[str, int] = {}
    seen_youtube: dict[str, int] = {}
    previous_date: date | None = None

    for index, row in enumerate(rows, start=1):
        where = f"row {index + 1} (position {row.get('position')!r})"

        try:
            position = int(row["position"])
        except (TypeError, ValueError):
            errors.append(f"{where}: position must be an integer")
            position = None
        if position is not None and position != index:
            errors.append(f"{where}: expected position {index}, got {position}")

        # Josh's on-screen number: matches position through 46, the bonus
        # "Damn I'm Cold" entry is 46.5, then position - 1 from 48 on.
        if index <= 46:
            expected_series = str(index)
        elif index == 47:
            expected_series = "46.5"
        else:
            expected_series = str(index - 1)
        series_number = (row.get("series_number") or "").strip()
        if series_number != expected_series:
            errors.append(
                f"{where}: expected series_number {expected_series}, "
                f"got {series_number!r}"
            )

        try:
            posted = date.fromisoformat(row["date"])
        except (TypeError, ValueError):
            errors.append(f"{where}: date must be YYYY-MM-DD, got {row['date']!r}")
            posted = None
        if posted is not None:
            if previous_date is not None and posted < previous_date:
                errors.append(
                    f"{where}: date {posted} is before the previous track's date "
                    f"{previous_date}; series order should not go backwards"
                )
            previous_date = posted

        for field in ("title", "artist", "instagram_url"):
            # album may be blank: loose leaks/freestyles are not on a release
            if not (row.get(field) or "").strip():
                errors.append(f"{where}: {field} must not be blank")

        instagram = (row.get("instagram_url") or "").strip()
        if instagram:
            parsed = urlparse(instagram)
            if parsed.scheme != "https" or not (parsed.hostname or "").endswith(
                "instagram.com"
            ) or "/reel/" not in parsed.path:
                errors.append(f"{where}: instagram_url must be an https Instagram reel URL")
            if instagram in seen_instagram:
                errors.append(
                    f"{where}: duplicate instagram_url also used at position "
                    f"{seen_instagram[instagram]}"
                )
            seen_instagram[instagram] = index

        album = (row.get("album") or "").strip()
        if album and not re.search(r"\(\d{4}\)$", album):
            errors.append(
                f"{where}: album must look like 'Project Name (Year)' or be blank, got {album!r}"
            )

        apple = (row.get("apple_music_url") or "").strip()
        if apple:
            parsed = urlparse(apple)
            if parsed.scheme != "https" or parsed.hostname != "music.apple.com":
                errors.append(f"{where}: apple_music_url must be an https music.apple.com URL")

        youtube = (row.get("youtube_url") or "").strip()
        if youtube:
            video_id = youtube_video_id(youtube)
            if not video_id or not re.fullmatch(r"[A-Za-z0-9_-]{6,}", video_id):
                errors.append(f"{where}: youtube_url must be a YouTube watch URL with a video id")
            elif video_id in seen_youtube:
                errors.append(
                    f"{where}: duplicate YouTube video also used at position "
                    f"{seen_youtube[video_id]}"
                )
            else:
                seen_youtube[video_id] = index

    if errors:
        print(f"Track data validation failed with {len(errors)} error(s):", file=sys.stderr)
        for error in errors:
            print(f"  - {error}", file=sys.stderr)
        return 1

    apple_count = sum(1 for row in rows if row["apple_music_url"].strip())
    youtube_count = sum(1 for row in rows if row["youtube_url"].strip())
    no_link_count = sum(
        1
        for row in rows
        if not row["apple_music_url"].strip() and not row["youtube_url"].strip()
    )
    album_count = sum(1 for row in rows if row["album"].strip())
    latest_series = rows[-1]["series_number"].strip() if rows else "—"
    print(
        f"OK: {len(rows)} tracks · up to #{latest_series} · {youtube_count} YouTube · "
        f"{apple_count} Apple Music · {album_count} with album/mixtape · "
        f"{no_link_count} with no confident link yet"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
