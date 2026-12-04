#!/usr/bin/env python3
"""Safely extract Karan's birthday/anniversary wishes from local WhatsApp exports."""
import argparse, csv, io, re, zipfile
from pathlib import Path

HEADER = re.compile(r"^(?P<date>\d{1,2}/\d{1,2}/\d{2,4}),?\s+(?P<time>\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\s+-\s+(?P<sender>[^:]+):\s?(?P<body>.*)$")
TARGETS = {"karan k bhandari", "karan bhandari"}
OCCASION = re.compile(r"\b(happy\s+(?:belated\s+)?birthday|birthday|b['’]?day|anniversary|wedding anniversary|many happy returns)\b", re.I)
MAX_FILES, MAX_BYTES, MAX_RATIO = 100, 25_000_000, 100
def safe_texts(source: Path):
    if source.suffix.lower() == ".txt":
        yield source.name, source.read_text(encoding="utf-8-sig", errors="replace")
    elif source.suffix.lower() == ".zip":
        with zipfile.ZipFile(source) as archive:
            infos = archive.infolist()
            if len(infos) > MAX_FILES: raise ValueError(f"{source}: too many archive entries")
            for info in infos:
                path = Path(info.filename)
                if path.is_absolute() or ".." in path.parts or info.is_dir(): continue
                if info.file_size > MAX_BYTES or (info.compress_size and info.file_size / info.compress_size > MAX_RATIO): continue
                if path.suffix.lower() == ".txt":
                    yield f"{source.name}:{info.filename}", archive.read(info).decode("utf-8-sig", errors="replace")

def messages(text):
    current = None
    for line in text.splitlines():
        match = HEADER.match(line)
        if match:
            if current: yield current
            current = match.groupdict()
        elif current: current["body"] += "\n" + line
    if current: yield current

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-dir", type=Path, default=Path("../data"))
    parser.add_argument("--output", type=Path, default=Path("artifacts/karan_occasion_review.csv"))
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    for source in args.input_dir.iterdir():
        for provenance, text in safe_texts(source):
            for msg in messages(text):
                sender, body = msg["sender"].strip(), msg["body"].strip()
                if sender.casefold() in TARGETS and body and not body.startswith("<Media omitted>") and OCCASION.search(body):
                    rows.append({"provenance": provenance, "timestamp": f'{msg["date"]} {msg["time"]}', "sender": sender, "message": body, "occasion_candidate": "anniversary" if "anniversary" in body.lower() else "birthday", "review_status": "pending"})
    with args.output.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=["provenance", "timestamp", "sender", "message", "occasion_candidate", "review_status"])
        writer.writeheader(); writer.writerows(rows)
    print(f"Wrote {len(rows)} review candidates to {args.output}")
if __name__ == "__main__": main()
