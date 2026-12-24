"""Measure candidate precision and compute review-only specialty weights (standard library)."""
import csv
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "outputs/analysis"
DATA = ROOT / "data/analysis"


def lines(name):
    with (OUT / name).open(encoding="utf-8-sig") as f:
        for line in f:
            yield json.loads(line)


def section(fields, description):
    weeks = sorted({int(k[:-1]) for k in fields if k.endswith("주")})
    goal = "수업목표" in fields
    overview = "개요" in fields
    points = int(description) + int(overview) + 2*goal + min(3,len(weeks))
    return dict(overview=overview, goal=goal, weeks=weeks, points=points,
                supported=goal or (bool(fields) and len(fields)+int(description)>=2))


def weight(label, sections, hits):
    desc = "교과목 해설" in hits.get(None, set())
    detail = {p:section(hits.get(p,set()),desc) for p in sections}
    votes = sum(x["supported"] for x in detail.values())
    total = sum(x["points"] for x in detail.values())
    # Keep single-source and minority-section claims visible but unscored.
    accepted = bool(detail) and 2*votes >= len(detail)
    return dict(label=label, description=desc, sections=detail, votes=votes,
                meanPoints=round(total/len(detail),4) if detail else None,
                weight=round(total/(7*len(detail)),4) if accepted else None)


def metrics(pred, refs):
    tp = fp = fn = first = exact = covered = 0
    for code, truth in refs.items():
        labels = pred[code]
        actual = set(labels)
        tp += len(actual & truth)
        fp += len(actual - truth)
        fn += len(truth - actual)
        covered += bool(labels)
        first += bool(labels and labels[0] in truth)
        exact += actual == truth
    return dict(n=len(refs),covered=covered,top1Hits=first,exact=exact,tp=tp,fp=fp,fn=fn,
                precision=round(tp/max(tp+fp,1),4),recall=round(tp/max(tp+fn,1),4),
                f1=round(2*tp/max(2*tp+fp+fn,1),4))


def table(name, head, rows):
    with (OUT/name).open("w",encoding="utf-8-sig",newline="") as f:
        w = csv.writer(f)
        w.writerow(head)
        w.writerows(rows)


def main():
    raw = json.loads((OUT/"specialties.json").read_text(encoding="utf8"))
    plans = defaultdict(set)
    for r in lines("plans.jsonl"):
        plans[r["code"]].add(r["plan"])
    evidence = defaultdict(lambda:defaultdict(set))
    for e in lines("skill-evidence.jsonl"):
        key = e["source"].split("?code=")[-1] if e["term"] else None
        if key and key not in plans[e["code"]]:
            raise ValueError("Unmatched section "+key)
        evidence[e["code"],e["label"]][key].add(e["field"])
    before, after, result = {}, {}, []
    flat = []
    for c in raw["courses"]:
        code = c["code"]
        if len(plans[code]) != c["plans"]:
            raise ValueError("Rebuild specialties before weighting "+code)
        before[code] = [x["label"] for x in c["specialties"]]
        details = [weight(label, sorted(plans[code]), evidence[code,label]) for label in before[code]]
        details.sort(key=lambda d:-(d["weight"] or 0))
        after[code] = [x["label"] for x in details if x["weight"] is not None]
        result.append(dict(code=code, name=c["name"], candidates=details))
        for d in details:
            sections = list(d["sections"].values())
            flat.append([code,c["name"],d["label"],d["weight"],"보류" if d["weight"] is None else "검토 후보",
                         int(d["description"]),len(sections),sum(x["overview"] for x in sections),
                         sum(x["goal"] for x in sections),sum(len(x["weeks"]) for x in sections),
                         d["votes"],d["meanPoints"]])
        if not details:
            flat.append([code,c["name"],None,None,c["status"],None,c["plans"],None,None,None,None,None])
    table("weights.csv",["코드","과목","전문역량","근거 가중치(0~1)","판정","해설 일치","전체 분반",
                         "개요 일치 분반","목표 일치 분반","일치 주차 합계","지지 분반","평균 근거점수(7점)"],flat)
    baseline = json.loads((DATA/"original-75.json").read_text(encoding="utf8"))
    refs, groups = {}, {}
    for group in ("reference","holdout"):
        for r in csv.DictReader((DATA/(group+".csv")).read_text(encoding="utf8").splitlines()):
            code = r["code"]
            if code in refs or r["plan"] not in plans[code]:
                raise ValueError("Invalid reference "+code)
            refs[code] = set(r["labels"].split("|"))
            groups[code] = group
    table("validation.csv",["코드","과목","표본","AI 독해 기준","기존 분류","교정 분류","가중치 부여","추가 예측","누락"],
          ([r["code"],r["name"],groups[k]," / ".join(sorted(refs[k]))," / ".join(baseline[k])," / ".join(before[k])," / ".join(after[k]),
            " / ".join(sorted(set(after[k])-refs[k]))," / ".join(sorted(refs[k]-set(after[k])))]
           for r in result if (k:=r["code"]) in refs))
    summary = dict(courses=sum(bool(x) for x in after.values()),weights=sum(map(len,after.values())))
    for group in ("reference","holdout"):
        sample = {k:v for k,v in refs.items() if groups[k]==group}
        summary[group] = dict(original=metrics(baseline,sample), corrected=metrics(before,sample),
                              weighted=metrics(after,sample))
    print(summary)
    (OUT/"weights.json").write_text(json.dumps(dict(summary=summary,courses=result),
                                               ensure_ascii=False,indent=2),encoding="utf8")


if __name__ == "__main__":
    main()
