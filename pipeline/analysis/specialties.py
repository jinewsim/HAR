"""Offline multilingual evidence ranking. Does not alter HAR's runtime scores."""
import csv
import hashlib
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "outputs/analysis"
DATA = ROOT / "data"
sys.path[:0] = [str(OUT / name) for name in ("tokenizer-lib", "deps")]
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
REV = "e8f8c211226b894fcb81acc59f3b34ba3efd5f42"
PORTAL = "https://info.hansung.ac.kr/jsp_21/student/kyomu/"
MIN_SIM = 0.37  # Experimental retrieval filter, not a probability.


def load(name):
    path = OUT / (name + ".jsonl")
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8-sig").splitlines() if line.strip()]


def normalize(s):
    # Two catalogue names have the programme suffix that the timetable omits.
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", s)).removesuffix("(상상더학기)")


def rank(texts):
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    model = ort.InferenceSession(str(OUT / "model_quint8_avx2.onnx"), options,
                                 providers=["CPUExecutionProvider"])
    tok = Tokenizer.from_file(str(OUT / "tokenizer.json"))
    tok.enable_truncation(max_length=128)
    tok.enable_padding(pad_id=tok.token_to_id("<pad>"), pad_token="<pad>")
    cache = OUT / "embeddings.npz"
    vectors = {}
    if cache.exists():
        with np.load(cache, allow_pickle=False) as saved:
            vectors.update(zip(saved["keys"], saved["vectors"]))
    keys = {t: hashlib.sha256((REV+t).encode()).hexdigest() for t in texts}
    pending = sorted((t for t in keys if keys[t] not in vectors), key=len)
    for i in range(0, len(pending), 16):
        batch = pending[i:i+16]
        enc = tok.encode_batch(batch)
        mask = np.array([v.attention_mask for v in enc], dtype=np.int64)
        hidden = model.run(None, {"input_ids": np.array([v.ids for v in enc], dtype=np.int64),
                                  "attention_mask": mask, "token_type_ids": np.zeros_like(mask)})[0]
        # Mean pool only real tokens and normalize for cosine similarity.
        pooled = (hidden * mask[..., None].astype(np.float32)).sum(1) / mask.sum(1, keepdims=True)
        pooled /= np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-9)
        vectors.update((keys[t], v) for t,v in zip(batch, pooled))
    np.savez(cache, keys=list(vectors), vectors=list(vectors.values()))
    return {t:vectors[k] for t,k in keys.items()}


def sources(courses):
    result = defaultdict(list)
    mismatches = []
    for kind in ("comments", "department", "plans"):
        for row in load(kind):
            code = row["code"]
            if normalize(row["name"]) != normalize(courses[code]["name"]):
                mismatches.append([code, row["name"]])
                continue
            if kind == "plans":
                url = PORTAL+"suupplan_main_view.jsp?code="+row["plan"]
                fields = [("개요",row["overview"]), ("수업목표",row["goals"])]
                fields += [(f"{i}주",v) for i,v in enumerate(row["weeks"],1)]
            else:
                url = row.get("source", PORTAL+"siganpyo_aui.jsp?viewMode=oc")
                fields = [("교과목 해설",row["text"] or row.get("en",""))]
            useful = [(k,v) for k,v in fields if len(v.strip()) >= 4 and v not in ("해당없음","해당 없음")
                      and normalize(v) != normalize(row["name"])]
            if useful:
                result[code].append((url,row.get("term"),useful))
    return result, mismatches


def main():
    courses = {c["code"]:c for c in json.loads((DATA/"hansung-official.json").read_text(encoding="utf8"))["courses"]}
    docs, mismatches = sources(courses)
    taxonomy = []
    for line in (DATA/"analysis/specialties.txt").read_text(encoding="utf8").splitlines():
        label, prompt, words = line.split("|")
        pattern = "|".join(re.escape(w).replace(r"\ ",r"\s*") for w in words.split(","))
        taxonomy.append((label, prompt, re.compile(r"(?<![A-Za-z])(?:"+pattern+r")(?![A-Za-z])", re.I)))
    texts = {p for _,p,_ in taxonomy}
    evidence = defaultdict(dict)
    support = defaultdict(set)
    for code, items in docs.items():
        for url, term, fields in items:
            for field, body in fields:
                for label,prompt,pattern in taxonomy:
                    # Avoid substrings such as 맞춤형 -> 춤 and 사무용 -> 무용.
                    match = next((m for m in pattern.finditer(body) if not (
                        m[0] in {"춤","무용"} and m.start() and "가" <= body[m.start()-1] <= "힣"
                        and not body[:m.start()].endswith(("한국","현대","전통","민속","창작")))), None)
                    if not match:
                        continue
                    snippet = body[max(0,match.start()-40):match.end()+70]
                    if label == "UX·UI 설계" and re.search("React|JSX|라우터|웹 애플리케이션",snippet,re.I) and not re.search("사용자 경험|사용성|디자인|리서치",snippet):
                        continue
                    if re.search(r"상위 전공 과목|후속 교과목|선수 과목|선수과목|수강한 학생|수강을 위한",snippet):
                        continue
                    if label == "영어 의사소통" and match[0]=="영문":
                        continue
                    if label == "마케팅·브랜드" and "마케팅 윤리" in snippet:
                        continue
                    if label == "역사 연구" and match[0] == "역사" and not ({"historycontent","historycuration"} & set(courses[code]["units"])) and not re.search(
                            "사료|역사학|한국사|서양사|세계사|동양사|역사적 사건|역사 연구|역사자료|역사문화|근현대사",
                            body + " " + courses[code]["name"]):
                        continue
                    if label == "언어학" and re.search("프로그래밍|C언|컴퓨터|파이썬|파이선|자바|코딩|Python",snippet,re.I):
                        continue
                    if re.search(r"활용\s*금지|사용\s*금지|허용하지 않|금지합니다",snippet):
                        continue
                    support[code,label].add(field)
                    key = (label, snippet, field, url)
                    evidence[code][key] = (prompt, match[0], url, term, field)
                    texts.add(snippet)
    vectors = rank(texts)
    rows = []
    traces = []
    for code, course in courses.items():
        best = {}
        for (label, snippet, field, url), (prompt, word, _, term, _) in evidence[code].items():
            fields = support[code,label]
            sim = float(vectors[snippet] @ vectors[prompt])
            if sim >= MIN_SIM:
                traces.append(dict(code=code,label=label,source=url,term=term,field=field,
                                   evidence=snippet,similarity=round(sim,4)))
            overview = fields.intersection({"교과목 해설","개요","수업목표"})
            # A single weekly mention (e.g. a guest presentation) is insufficient.
            if not overview and len(fields)<2:
                continue
            if overview and field not in overview:
                continue
            if sim < MIN_SIM or (len(fields)==1 and sim<0.50) or (label in best and sim <= best[label]["similarity"]):
                continue
            best[label] = dict(label=label, similarity=round(sim,4), match=word, field=field,
                               supportingFields=sorted(fields),
                               evidence=snippet, source=url, term=term)
        def priority(x):
            main = x["field"] in {"교과목 해설","개요","수업목표"}
            title_match = normalize(x["match"]).casefold() in normalize(course["name"]).casefold()
            return (not main, not title_match, -min(4,len(x["supportingFields"])),-x["similarity"])
        candidates = sorted(best.values(),key=priority)[:3]
        plan_count = sum(bool(t) for _,t,_ in docs[code])
        status = "검토 후보" if candidates else ("근거 부족" if docs[code] else "본문 없음")
        rows.append(dict(code=code, name=course["name"],status=status,plans=plan_count,
                         description=any(not t for _,t,_ in docs[code]), specialties=candidates))
    with (OUT/"skill-evidence.jsonl").open("w",encoding="utf8") as f:
        for item in traces:
            f.write(json.dumps(item,ensure_ascii=False)+"\n")
    summary = dict(courses=len(rows), descriptions=sum(r["description"] for r in rows),
                   sections=len(load("sections")), plans=sum(r["plans"] for r in rows),
                   withPlan=sum(bool(r["plans"]) for r in rows),
                   withText=sum(r["status"]!="본문 없음" for r in rows),
                   withCandidate=sum(bool(r["specialties"]) for r in rows),
                   labels=len(taxonomy),mismatches=mismatches)
    print(json.dumps(summary,ensure_ascii=False)[:550])
    report = dict(model=MODEL,revision=REV,threshold=MIN_SIM,summary=summary,courses=rows)
    # Share derived labels without distributing raw lesson plans.
    compact = {courses[r["code"]]["id"]:[s["label"] for s in r["specialties"]] for r in rows}
    (OUT/"specialty-labels.json").write_text(json.dumps(compact,ensure_ascii=False,indent=2)+"\n", encoding="utf8")
    (OUT/"specialties.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf8")
    with (OUT/"specialties.csv").open("w",encoding="utf-8-sig",newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["과목코드","과목명","해설","계획서 수","판정","전문역량 후보","대표 근거 위치","대표 근거","원문"])
        for r in rows:
            skills = r["specialties"]
            first = skills[0] if skills else {}
            values = [r["code"],r["name"],"있음" if r["description"] else "없음",r["plans"],r["status"],
                      " / ".join(s["label"] for s in skills),first.get("field",""),first.get("evidence",""),first.get("source","")]
            writer.writerow(["'"+v if isinstance(v,str) and v.lstrip().startswith(("=","+","-","@")) else v for v in values])


if __name__ == "__main__":
    main()
