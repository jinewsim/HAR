"""과목별 KNOW 지식 33개 영역 후보와 근거 문장(1차, 임베딩 기반).

입력(저장소 루트 기준, Git 제외 폴더):
  outputs/analysis/plans.jsonl, comments.jsonl      학교 수업계획서·교과목 해설
  outputs/analysis/work24/knowledge.json            고용24 지식 33개 이름·설명
  outputs/analysis/model_quint8_avx2.onnx, tokenizer.json   다국어 MiniLM
출력: outputs/analysis/know-map/course-knowledge.csv, course-knowledge.json, gold-sample.csv

판정이 아니라 사람·LLM 검토용 후보다. 점수는 문장-영역 설명 코사인 유사도이며 숙련도나 가중치가 아니다.
사용: python pipeline/analysis/know_map.py [저장소 루트]
"""
import csv, json, random, re, sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
src = root / "outputs/analysis"
out = src / "know-map"
TOP_K = 5            # 과목별로 남길 영역 후보 수
SENT_PER_AREA = 3    # 영역 점수 = 상위 3문장 유사도 평균 (문장 하나에 끌려가지 않게)
CLOSE = 0.02         # 1·2순위 차이가 이보다 작으면 '경합'으로 표시
GOLD_N, GOLD_MIN, SEED = 100, 8, 20261220
SKIP = re.compile(r"^(중간|기말)(고사|시험|평가)|^(강의|수업|과목)\s*(소개|안내)|^오리엔테이션|^보강|^휴강|^시험|^평가$|^정리$|^복습$")


NOISE = re.compile(r"캡스톤\s*디자인|\(상상더학기\)|\(IPP\)")


def sentences(text):
    text = NOISE.sub(" ", text or "")
    for part in re.split(r"(?<=[.!?다])\s+|\s*/\s*|\n+", text):
        part = part.strip(" -·•\t")
        if len(part) >= 6 and not SKIP.search(part):
            yield part[:300]


def course_texts():
    texts = defaultdict(list)
    for line in open(src / "plans.jsonl", encoding="utf-8"):
        p = json.loads(line)
        texts[p["code"]] += [("과목명", s) for s in sentences(p.get("name"))]
        for field in ("overview", "goals"):
            texts[p["code"]] += [("계획서 " + ("개요" if field == "overview" else "목표"), s) for s in sentences(p.get(field))]
        texts[p["code"]] += [("계획서 주차", s) for w in p.get("weeks") or [] for s in sentences(w)]
    for line in open(src / "comments.jsonl", encoding="utf-8"):
        c = json.loads(line)
        texts[c["code"]] += [("과목명", s) for s in sentences(c.get("name"))]
        texts[c["code"]] += [("교과목 해설", s) for s in sentences(c.get("text"))]
    unique = {}
    for code, items in texts.items():
        seen, keep = set(), []
        for kind, s in items:
            if s not in seen:
                seen.add(s); keep.append((kind, s))
        unique[code] = keep[:80]
    return unique


class Encoder:
    def __init__(self):
        self.tok = Tokenizer.from_file(str(src / "tokenizer.json"))
        self.tok.enable_truncation(128); self.tok.enable_padding()
        self.sess = ort.InferenceSession(str(src / "model_quint8_avx2.onnx"), providers=["CPUExecutionProvider"])
        self.names = {i.name for i in self.sess.get_inputs()}

    def __call__(self, texts, batch=64):
        vecs = []
        for i in range(0, len(texts), batch):
            enc = self.tok.encode_batch(texts[i:i + batch])
            ids = np.array([e.ids for e in enc], dtype=np.int64)
            mask = np.array([e.attention_mask for e in enc], dtype=np.int64)
            feed = {"input_ids": ids, "attention_mask": mask}
            if "token_type_ids" in self.names:
                feed["token_type_ids"] = np.zeros_like(ids)
            hidden = self.sess.run(None, feed)[0]
            pooled = (hidden * mask[..., None]).sum(1) / mask.sum(1, keepdims=True)
            vecs.append(pooled / np.linalg.norm(pooled, axis=1, keepdims=True))
        return np.vstack(vecs)


def main():
    catalog = json.load(open(root / "data/advisor-catalog.json", encoding="utf-8"))
    college_of = {k: t.get("college", "") for k, t in catalog["tracks"].items()}
    courses = {c["code"]: c for c in catalog["courses"]}
    knowledge = json.load(open(src / "work24/knowledge.json", encoding="utf-8"))
    texts = course_texts()
    enc = Encoder()
    area_vec = enc([f"{k['name']}: {k['description']}" for k in knowledge])

    flat = [(code, kind, s) for code, items in texts.items() if code in courses for kind, s in items]
    sent_vec = enc([s for _, _, s in flat])
    by_course = defaultdict(list)
    for i, (code, _, _) in enumerate(flat):
        by_course[code].append(i)

    rows, detail = [], {}
    for code, c in courses.items():
        colleges = sorted({college_of.get(m["unit"], "") for m in c.get("memberships", [])} - {""})
        base = {"code": code, "name": c["name"], "credits": c.get("credits"), "college": colleges[0] if colleges else "교양·기타",
                "colleges": "|".join(colleges)}
        idx = by_course.get(code)
        if not idx:
            rows.append({**base, "status": "자료 없음"}); continue
        sim = sent_vec[idx] @ area_vec.T                    # 문장 × 영역
        k = min(SENT_PER_AREA, len(idx))
        score = np.sort(sim, axis=0)[-k:].mean(0)
        order = np.argsort(-score)[:TOP_K]
        cands = []
        for a in order:
            best = idx[int(np.argmax(sim[:, a]))]
            cands.append({"area": knowledge[a]["name"], "score": round(float(score[a]), 3),
                          "evidenceKind": flat[best][1], "evidence": flat[best][2]})
        margin = cands[0]["score"] - cands[1]["score"]
        name_only = all(flat[i][1] == "과목명" for i in idx)
        status = "과목명만" if name_only else "경합" if margin < CLOSE else "후보"
        row = {**base, "status": status, "sentences": len(idx), "margin": round(margin, 3)}
        for n, cand in enumerate(cands, 1):
            row[f"area{n}"] = cand["area"]; row[f"score{n}"] = cand["score"]
        row["evidence1"] = cands[0]["evidence"]; row["evidence1Kind"] = cands[0]["evidenceKind"]
        row["evidence2"] = cands[1]["evidence"]
        rows.append(row); detail[code] = {**base, "candidates": cands}

    out.mkdir(parents=True, exist_ok=True)
    fields = ["code", "name", "credits", "college", "colleges", "status", "sentences", "margin"] + \
             [f for n in range(1, TOP_K + 1) for f in (f"area{n}", f"score{n}")] + ["evidence1Kind", "evidence1", "evidence2"]
    with open(out / "course-knowledge.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore"); w.writeheader(); w.writerows(rows)
    json.dump(detail, open(out / "course-knowledge.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # 골드셋: 단과대학별 비례 층화(최소 GOLD_MIN), 자료 있는 과목만, 고정 시드
    rng = random.Random(SEED)
    pool = defaultdict(list)
    for r in rows:
        if r["status"] in ("후보", "경합"):
            pool[r["college"]].append(r)
    total = sum(len(v) for v in pool.values())
    quota = {c: max(GOLD_MIN, round(GOLD_N * len(v) / total)) for c, v in pool.items()}
    while sum(quota.values()) > GOLD_N:
        quota[max(quota, key=quota.get)] -= 1
    gold = [r for c, v in sorted(pool.items()) for r in rng.sample(v, min(quota[c], len(v)))]
    with open(out / "gold-sample.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["code", "name", "college", "AI 1순위", "AI 2순위", "AI 3순위", "AI 근거",
                    "검토자A primary", "검토자A secondary", "검토자B primary", "검토자B secondary", "합의", "메모"])
        for r in gold:
            w.writerow([r["code"], r["name"], r["college"], r["area1"], r["area2"], r["area3"], r["evidence1"]] + [""] * 6)

    from collections import Counter
    print("과목", len(rows), Counter(r["status"] for r in rows))
    print("1순위 분포", Counter(r.get("area1") for r in rows if r.get("area1")).most_common(33))
    print("골드셋", len(gold), Counter(r["college"] for r in gold))


if __name__ == "__main__":
    main()
