"""과목 → KNOW 지식 33개 영역 AI 2차 판정 (Notion 설계 문서 5장 알고리즘 A의 2·3단계).

1차(know_map.py) 후보를 참고로 주되, 33개 영역 전체를 닫힌 목록으로 두고 primary 1개, secondary 최대 2개와
근거 문장(원문 그대로 인용)을 받는다. 같은 과목을 RUNS번 판정해 primary가 모두 같으면 high, 아니면 low.
근거 인용이 원문에 없으면 그 판정은 무효(evidence_ok=false)로 표시한다. AI는 분류와 근거 추출만 하고 숫자를 만들지 않는다.

Azure OpenAI v1 API(gpt-5-mini 배포)를 쓴다. backend/.env(또는 환경변수)에 다음 값을 둔다:
  AZURE_OPENAI_API_KEY(또는 OPENAI_API_KEY), AZURE_OPENAI_ENDPOINT(https://<리소스>.services.ai.azure.com/openai/v1,
  /openai/v1은 빠져도 붙여 준다), AZURE_OPENAI_DEPLOYMENT(배포 이름, 예: gpt-5-mini)
사용 (저장소 루트):
  pip install openai
  python pipeline/analysis/know_judge.py run --limit 5      # 시험: 앞 5과목 × 3회
  python pipeline/analysis/know_judge.py run                # 전체. 중단돼도 다시 실행하면 이어서 한다
  python pipeline/analysis/know_judge.py collect            # v2 결과와 1차 비교 요약
출력: outputs/analysis/know-map/v2/ (Git 제외 폴더)
"""
import argparse, csv, json, re, sys, time
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(".")
SRC = ROOT / "outputs/analysis"
V1 = SRC / "know-map"
V2 = V1 / "v2"
NOISE = re.compile(r"\(상상더학기\)|\(IPP\)")
MAX_SENT = 60

RULES = """너는 대학 교과목을 한국직업정보(KNOW) 지식 33개 영역에 분류하는 검토자다. 판정 기준:
1. primary는 이 과목이 가장 많이 다루는 지식 영역 정확히 1개, secondary는 상당 부분 다루는 영역 0~2개. 확신이 없으면 secondary를 비워라.
2. 반드시 아래 33개 이름 중에서만 고른다. 근거(evidence)는 제공된 과목 원문에서 한 문장을 글자 그대로 복사한다. 요약하거나 고치지 마라.
3. '컴퓨터와 전자공학'은 KNOW의 원 기준(O*NET Computers and Electronics)대로 컴퓨터 하드웨어·전자뿐 아니라 소프트웨어, 프로그래밍, 데이터베이스, 운영체제, 응용 프로그램 개발을 포함한다.
4. '디자인'은 밑그림·제도·시각/제품/의상/공간 디자인 같은 조형적 디자인 기법을 다룰 때만 쓴다. 공학의 '설계'(회로·시스템·소프트웨어·기계 설계)는 디자인이 아니라 해당 공학 영역(공학과 기술, 컴퓨터와 전자공학, 기계 등)으로 본다. 다만 CAD 제도·도면 작성이 중심이면 디자인을 secondary로 둘 수 있다. 과목명의 '캡스톤디자인'은 종합 프로젝트라는 뜻이지 디자인 영역의 근거가 아니다.
5. '국어'는 한국어 문법·작문·맞춤법·국어학/국문학을 다룰 때만, '교육 및 훈련'은 교수법·교육학·교재 개발처럼 가르치는 방법 자체를 다룰 때만 쓴다. 수업이 한국어로 진행되거나 무언가를 가르친다는 이유로 고르지 마라.
6. '예술'은 음악·무용·미술·연극 자체를 다룰 때, '의사소통과 미디어'는 매체를 통한 전달·미디어 제작을 다룰 때 쓴다.
7. has_practice: 원문에 실습·프로젝트·팀 과제·작품 제작·스튜디오·캡스톤 같은 수행 활동이 명시돼 있으면 true. practice_basis에 그 근거 문장을 원문 그대로 복사하고, 없으면 빈 문자열.

33개 영역 (이름: 고용24 설명):
"""


def load_texts():
    texts, names = defaultdict(list), {}
    for line in open(SRC / "plans.jsonl", encoding="utf-8"):
        p = json.loads(line); names[p["code"]] = p["name"]
        parts = [p.get("overview"), *str(p.get("goals") or "").split(" / "), *(p.get("weeks") or [])]
        texts[p["code"]] += [NOISE.sub("", s).strip() for s in parts if s and len(s.strip()) >= 4]
    for line in open(SRC / "comments.jsonl", encoding="utf-8"):
        c = json.loads(line); names.setdefault(c["code"], c["name"])
        if c.get("text"):
            texts[c["code"]].append(NOISE.sub("", c["text"]).strip())
    out = {}
    for code, items in texts.items():
        seen, keep = set(), []
        for s in items:
            if s not in seen:
                seen.add(s); keep.append(s[:500])
        out[code] = keep[:MAX_SENT]
    return out, names


def schema(areas):
    enum = {"type": "string", "enum": areas}
    return {"type": "object", "additionalProperties": False,
            "required": ["primary", "primary_evidence", "secondary", "has_practice", "practice_basis"],
            "properties": {
                "primary": enum, "primary_evidence": {"type": "string"},
                "secondary": {"type": "array", "items": {"type": "object", "additionalProperties": False,
                              "required": ["area", "evidence"], "properties": {"area": enum, "evidence": {"type": "string"}}}},
                "has_practice": {"type": "boolean"}, "practice_basis": {"type": "string"}}}


def env_value(name):
    import os
    if os.environ.get(name):
        return os.environ[name].strip()
    env = ROOT / "backend/.env"
    for line in env.read_text(encoding="utf-8").splitlines() if env.exists() else []:
        if line.startswith(name + "="):
            return line.split("=", 1)[1].strip().strip('"\'')
    return ""


def client():
    """Azure OpenAI v1 방식: 일반 OpenAI 클라이언트에 base_url=<엔드포인트>/openai/v1, model=배포 이름."""
    from openai import OpenAI
    key = env_value("AZURE_OPENAI_API_KEY") or env_value("OPENAI_API_KEY")
    endpoint = env_value("AZURE_OPENAI_ENDPOINT").rstrip("/")
    missing = [n for n, v in (("AZURE_OPENAI_API_KEY(또는 OPENAI_API_KEY)", key), ("AZURE_OPENAI_ENDPOINT", endpoint),
                              ("AZURE_OPENAI_DEPLOYMENT", env_value("AZURE_OPENAI_DEPLOYMENT"))) if not v]
    if missing:
        sys.exit("backend/.env에 값이 없습니다: " + ", ".join(missing))
    if not endpoint.endswith("/openai/v1"):
        endpoint += "/openai/v1"
    return OpenAI(base_url=endpoint, api_key=key)


def run(args):
    from concurrent.futures import ThreadPoolExecutor, as_completed
    knowledge = json.load(open(SRC / "work24/knowledge.json", encoding="utf-8"))
    areas = [k["name"] for k in knowledge]
    system = RULES + "\n".join(f"- {k['name']}: {k['description']}" for k in knowledge)
    fmt = {"type": "json_schema", "json_schema": {"name": "course_knowledge", "strict": True, "schema": schema(areas)}}
    v1 = {r["code"]: r for r in csv.DictReader(open(V1 / "course-knowledge.csv", encoding="utf-8-sig"))}
    texts, names = load_texts()
    codes = [c for c, r in v1.items() if r["status"] in ("후보", "경합") and texts.get(c)]
    if args.limit:
        codes = codes[:args.limit]
    V2.mkdir(parents=True, exist_ok=True)
    raw = V2 / "raw.jsonl"
    done = {json.loads(l)["id"] for l in open(raw, encoding="utf-8")} if raw.exists() else set()
    jobs = [(c, i) for c in codes for i in range(args.runs) if f"{c}__{i}" not in done]
    model = args.model or env_value("AZURE_OPENAI_DEPLOYMENT")
    json.dump({"model": model, "runs": args.runs, "updated": time.strftime("%Y-%m-%d %H:%M")},
              open(V2 / "meta.json", "w"), indent=1)
    api = client()

    def ask(code, i):
        r = v1[code]
        hint = ", ".join(r[f"area{n}"] for n in range(1, 6) if r.get(f"area{n}"))
        body = (f"과목: {names.get(code, r['name'])} ({code}), 소속: {r['colleges'] or r['college']}\n"
                f"1차 유사도 후보(참고용, 틀릴 수 있음): {hint}\n\n과목 원문:\n" + "\n".join(f"- {s}" for s in texts[code]))
        for attempt in range(4):
            try:
                res = api.chat.completions.create(model=model, reasoning_effort="low", response_format=fmt,
                                                  messages=[{"role": "system", "content": system}, {"role": "user", "content": body}])
                ch = res.choices[0]
                return {"id": f"{code}__{i}", "finish": ch.finish_reason, "content": ch.message.content,
                        "usage": {"input": res.usage.prompt_tokens, "output": res.usage.completion_tokens}}
            except Exception as e:  # 일시 오류는 기다렸다가 다시 시도
                err = f"{type(e).__name__}: {str(e)[:200]}"
                time.sleep(5 * 2 ** attempt)
        return {"id": f"{code}__{i}", "finish": "error", "error": err}

    usage = Counter()
    with open(raw, "a", encoding="utf-8") as out, ThreadPoolExecutor(args.workers) as pool:
        futures = [pool.submit(ask, c, i) for c, i in jobs]
        for n, f in enumerate(as_completed(futures), 1):
            rec = f.result(); out.write(json.dumps(rec, ensure_ascii=False) + "\n"); out.flush()
            usage.update(rec.get("usage", {}))
            if rec["finish"] == "error":
                print("실패:", rec["id"], rec["error"])
            if n % 50 == 0 or n == len(jobs):
                print(f"{n}/{len(jobs)} 완료, 토큰 입력 {usage['input']:,} 출력 {usage['output']:,}")
    print(f"요청 {len(jobs)}개 끝. 이미 있던 결과 {len(done)}개는 건너뜀.")


def norm(s):
    # 원문을 "- " 목록으로 보내므로 인용 앞의 목록 기호는 떼고 비교한다
    return re.sub(r"\s+", "", re.sub(r"^\s*[-•·]\s*", "", s or ""))


def collect(args):
    meta = json.load(open(V2 / "meta.json"))
    texts, _ = load_texts()
    runs, failed, usage = defaultdict(list), [], Counter()
    for line in open(V2 / "raw.jsonl", encoding="utf-8"):
        rec = json.loads(line); code = rec["id"].split("__")[0]
        usage.update(rec.get("usage", {}))
        if rec["finish"] != "stop" or not rec.get("content"):
            failed.append(rec["id"]); continue
        data = json.loads(rec["content"])
        source = norm(" ".join(texts.get(code, [])))
        data["evidence_ok"] = bool(data["primary_evidence"]) and norm(data["primary_evidence"]) in source
        runs[code].append(data)


    v1 = {r["code"]: r for r in csv.DictReader(open(V1 / "course-knowledge.csv", encoding="utf-8-sig"))}
    rows = []
    for code, r in v1.items():
        base = {"code": code, "name": r["name"], "college": r["college"], "v1_area1": r.get("area1", "")}
        rs = [x for x in runs.get(code, []) if x["evidence_ok"]]
        if not rs:
            rows.append({**base, "status": "판정 없음" if code not in runs else "근거 불일치"}); continue
        votes = Counter(x["primary"] for x in rs)
        primary, n = votes.most_common(1)[0]
        sec = Counter(s["area"] for x in rs for s in x["secondary"] if s["area"] != primary)
        need = 2 if len(rs) >= 2 else 1
        secondary = [a for a, c in sec.most_common() if c >= need][:2]
        pick = next(x for x in rs if x["primary"] == primary)
        practice = Counter(x["has_practice"] for x in rs).most_common(1)[0][0]
        rows.append({**base, "status": "판정", "primary": primary,
                     "confidence": "high" if n == len(rs) == meta["runs"] else "low",
                     "votes": f"{n}/{len(rs)}", "secondary": "|".join(secondary),
                     "evidence": pick["primary_evidence"], "has_practice": practice,
                     "practice_basis": next((x["practice_basis"] for x in rs if x["has_practice"] == practice), ""),
                     "changed": "예" if primary != r.get("area1") else ""})
    fields = ["code", "name", "college", "status", "primary", "confidence", "votes", "secondary", "evidence",
              "has_practice", "practice_basis", "v1_area1", "changed"]
    with open(V2 / "course-knowledge.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore"); w.writeheader(); w.writerows(rows)
    json.dump(dict(runs), open(V2 / "runs.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    judged = [r for r in rows if r["status"] == "판정"]
    v1d, v2d = Counter(r["v1_area1"] for r in judged), Counter(r["primary"] for r in judged)
    it = [r for r in judged if r["college"] == "IT공과대학"]
    lines = [f"# 2차 판정 요약 ({meta['model']}, {meta['runs']}회, {meta['updated']})", "",
             f"- 판정 {len(judged)}개, 근거 불일치 {sum(r['status'] == '근거 불일치' for r in rows)}개, 아직 판정 없음 {sum(r['status'] == '판정 없음' for r in rows)}개, 실패 요청 {len(failed)}개",
             f"- 신뢰도 high {sum(r['confidence'] == 'high' for r in judged)}개, low {sum(r['confidence'] == 'low' for r in judged)}개",
             f"- 1차 1순위와 primary가 바뀐 과목 {sum(bool(r['changed']) for r in judged)}개",
             f"- IT공과대학 '디자인' primary: 1차 {sum(r['v1_area1'] == '디자인' for r in it)} → 2차 {sum(r['primary'] == '디자인' for r in it)}",
             f"- IT공과대학 '컴퓨터와 전자공학' primary: 1차 {sum(r['v1_area1'] == '컴퓨터와 전자공학' for r in it)} → 2차 {sum(r['primary'] == '컴퓨터와 전자공학' for r in it)}",
             f"- 토큰: 입력 {usage['input']:,}, 출력 {usage['output']:,}", "",
             "| 영역 | 1차 | 2차 |", "|---|---:|---:|"]
    lines += [f"| {a} | {v1d[a]} | {v2d[a]} |" for a in sorted(set(v1d) | set(v2d), key=lambda a: -v2d[a])]
    (V2 / "SUMMARY.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[:9]))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("run"); s.add_argument("--model", default="", help="Azure 배포 이름. 비우면 AZURE_OPENAI_DEPLOYMENT")
    s.add_argument("--runs", type=int, default=3); s.add_argument("--limit", type=int, default=0)
    s.add_argument("--workers", type=int, default=6)
    sub.add_parser("collect")
    a = ap.parse_args()
    {"run": run, "collect": collect}[a.cmd](a)
