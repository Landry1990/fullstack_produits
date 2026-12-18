"""Extrait les textes Mémo pointés par le tail binaire de MQ_FORM.MYD.

Génère mq_form_tail_memos.csv : form_id;memo_text
"""
import csv
import os
import struct
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
EXPORT_DIR = os.path.join(BASE, 'export')
FORM_PATH = os.path.join(BASE, 'MQ_FORM.MYD')
MEMO_CSV = os.path.join(EXPORT_DIR, 'mq_memo.csv')
OUT_CSV = os.path.join(EXPORT_DIR, 'mq_form_tail_memos.csv')

RECORD_LEN = 382


def load_memo_records():
    records = []
    by_id = {}
    with open(MEMO_CSV, 'r', encoding='utf-8') as f:
        for r in csv.DictReader(f, delimiter=';'):
            text = (r.get('texte') or '').strip()
            records.append(text)
            try:
                by_id[int(r['id'])] = text
            except (ValueError, KeyError):
                pass
    return records, by_id


def main():
    memo_records, memo_by_id = load_memo_records()
    print(f'MEMO records: {len(memo_records)}')
    if not os.path.exists(FORM_PATH):
        print(f'Missing {FORM_PATH}', file=sys.stderr)
        return

    written = 0
    with open(FORM_PATH, 'rb') as f, open(OUT_CSV, 'w', encoding='utf-8', newline='') as out:
        writer = csv.writer(out, delimiter=';', quoting=csv.QUOTE_MINIMAL)
        writer.writerow(['form_id', 'memo_text'])
        while True:
            rec = f.read(RECORD_LEN)
            if len(rec) < RECORD_LEN:
                break
            form_id = str(struct.unpack('<I', rec[1:5])[0])
            seen = set()
            # Scan tail from offset 200 (après le nom lisible)
            for o in range(200, RECORD_LEN - 3, 4):
                v = struct.unpack('<I', rec[o:o + 4])[0]
                if v in seen:
                    continue
                # candidat : offset mémo (< 30M) ou id mémo (~1e9)
                text = None
                if 1000 <= v < 30_000_000:
                    rn = v // 255
                    if 0 <= rn < len(memo_records):
                        text = memo_records[rn]
                elif 900_000_000 <= v <= 1_100_000_000:
                    text = memo_by_id.get(v)
                if text and len(text) > 5 and text not in ('Rien à signaler.',):
                    seen.add(v)
                    writer.writerow([form_id, text])
                    written += 1
    print(f'Wrote {written} rows to {OUT_CSV}')


if __name__ == '__main__':
    main()
