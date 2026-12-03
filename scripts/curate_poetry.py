#!/usr/bin/env python3
"""Create a review sheet for poetry; never promotes text to training without approval."""
import argparse, csv, io, re, zipfile
from pathlib import Path

KEYWORDS = re.compile(r"\b(birthday|anniversary|celebrat|belov|wedding|union|year|joy|wish)\b", re.I)

def read_csv(path: Path):
    with path.open(encoding="utf-8-sig", errors="replace") as f:
        for row in csv.DictReader(f):
            text = next((str(value) for key, value in row.items() if value and ("text" in key.lower() or "poem" in key.lower() or "variation" in key.lower())), "")
            if text and KEYWORDS.search(text): yield text

def read_zip_csv(path: Path):
    with zipfile.ZipFile(path) as archive:
        for info in archive.infolist():
            member = Path(info.filename)
            if member.is_absolute() or ".." in member.parts or member.suffix.lower() != ".csv" or info.file_size > 25_000_000: continue
            with io.TextIOWrapper(archive.open(info), encoding="utf-8-sig", errors="replace") as f:
                for row in csv.DictReader(f):
                    text = next((str(value) for key, value in row.items() if value and ("text" in key.lower() or "poem" in key.lower() or "variation" in key.lower())), "")
                    if text and KEYWORDS.search(text): yield text

def main():
    p = argparse.ArgumentParser(); p.add_argument("--data-dir", type=Path, default=Path("../data")); p.add_argument("--output", type=Path, default=Path("artifacts/poetry_review.csv"))
    args = p.parse_args(); args.output.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    for path in args.data_dir.glob("*.csv"):
        rows += [{"source": path.name, "text": text, "review_status": "pending", "license_verified": "no"} for text in read_csv(path)]
    for path in args.data_dir.glob("*.zip"):
        rows += [{"source": path.name, "text": text, "review_status": "pending", "license_verified": "no"} for text in read_zip_csv(path)]
    with args.output.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["source", "text", "review_status", "license_verified"]); writer.writeheader(); writer.writerows(rows)
    print(f"Wrote {len(rows)} poetry candidates; verify rights and approve manually before training.")
if __name__ == "__main__": main()
