#!/usr/bin/env python3
"""Promote locally approved review rows into QLoRA instruction/output JSONL."""
import argparse, csv, json, random
from pathlib import Path

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--review", type=Path, default=Path("artifacts/karan_occasion_review.csv"))
    p.add_argument("--out-dir", type=Path, default=Path("artifacts"))
    args = p.parse_args()
    rows = list(csv.DictReader(args.review.open(encoding="utf-8")))
    approved = [row for row in rows if row.get("message", "").strip()]
    random.Random(42).shuffle(approved)
    split = max(1, int(len(approved) * .9))
    args.out_dir.mkdir(parents=True, exist_ok=True)
    for name, items in (("approved_train.jsonl", approved[:split]), ("approved_valid.jsonl", approved[split:])):
        with (args.out_dir / name).open("w", encoding="utf-8") as file:
            for row in items:
                instruction = f'Write a warm {row["occasion_candidate"]} greeting in Karan Bhandari’s concise style.'
                file.write(json.dumps({"instruction": instruction, "output": row["message"]}, ensure_ascii=False) + "\n")
    print(f"Wrote {split} train and {len(approved)-split} validation examples.")
if __name__ == "__main__": main()
