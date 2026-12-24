"""Build the review catalogue without changing the v1 scoring engine."""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data/analysis/careers"
OUT = ROOT / "outputs/analysis/careers"


def table(file, key):
    with (DATA/file).open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    mapping = {row[key]:row for row in rows}
    if len(mapping) != len(rows) or "" in mapping:
        raise ValueError(f"duplicate or missing key in {file}")
    for row in rows:
        for name, value in row.items():
            if name.endswith("Ids"):
                row[name] = value.split("|") if value else []
                if len(set(row[name])) != len(row[name]):
                    raise ValueError(f"duplicate mapping in {row[key]}")
    return mapping


def build():
    roles = table("roles.csv","id")
    pathways = table("pathways.csv","id")
    old = table("legacy.csv","oldId")
    catalog = json.loads((ROOT/"data/advisor-catalog.json").read_text(encoding="utf8"))
    active = {k:t for k,t in catalog["tracks"].items() if not k.startswith("existing-")}
    assert set(pathways) == set(active)
    assert set(old) == set(catalog["jobs"])
    seen = set()
    for k,t in pathways.items():
        assert (t["name"],t["kind"]) == (active[k]["name"],active[k]["kind"])
        assert t["oldJobIds"] == [j for j,v in catalog["jobs"].items() if k in v["tracks"]]
        assert bool(t["roleIds"]) == (k!="selfdesigned")
        assert t["source"].startswith("https://www.hansung.ac.kr/")
        seen.update(t["roleIds"])
    assert seen == set(roles)
    for j,entry in old.items():
        assert entry["oldName"] == catalog["jobs"][j]["name"]
        assert entry["roleIds"] and set(entry["roleIds"]) <= seen
        assert (entry["action"]=="재선택") == (len(entry["roleIds"])>1)
    for r in roles.values():
        assert r["task"] and r["family"]
        assert bool(r["work24Group"]) == bool(r["work24SearchCode"])
        assert len({bool(r[k]) for k in ["ncsName","ncsCode","exampleUnit","unitCode"]})==1
        if r["ncsCode"]:
            assert len(r["ncsCode"])==8 and r["unitCode"].startswith(r["ncsCode"])
    return dict(version="har-careers-2026.12-draft",roles=roles,pathways=pathways,legacy=old)


def audit_sources(data):
    # Optional cross-check against the downloaded official pages, kept outside Git.
    import re
    units = {r["id"]:r["items"] for r in map(json.loads,(OUT/"units.jsonl").read_text(encoding="utf-8-sig").splitlines())}
    names = {r["ncsLclasCd"]+r["ncsMclasCd"]+r["ncsSclasCd"]+r["ncsSubdCd"]:r["ncsSubdCdnm"]
             for r in map(json.loads,(OUT/"ncsD.jsonl").read_text(encoding="utf-8-sig").splitlines())}
    jobs = dict(re.findall('name="jobsCd" value="([^"]+)".{0,220}?name="jobsNm" value="([^"]+)"',
                           (OUT/"work.html").read_text(encoding="utf-8-sig"),re.S))
    for r in data["roles"].values():
        if r["ncsCode"]:
            assert names[r["ncsCode"]] == r["ncsName"]
            assert any(x["ncsClCd"]==r["unitCode"] and x["compeUnitName"]==r["exampleUnit"]
                       for x in units[r["ncsCode"]])
        if r["work24Group"]:
            assert jobs[r["work24SearchCode"]] == r["work24Group"]
    def norm(text):
        return re.sub("[^가-힣a-zA-Z0-9]","",text)
    for p in data["pathways"].values():
        if "#page=" in p["source"]:
            page = p["source"].split("#page=")[1]
            txt = (OUT/f"g{page}.txt").read_text(encoding="utf8")
            assert "졸업 후 진로" in txt and norm(p["name"]).removesuffix("트랙") in norm(txt)
        else:
            page=p["source"].split("/")[-2]
            assert norm(p["name"]) in norm((OUT/f"{page}.html").read_text(encoding="utf-8-sig"))


if __name__ == "__main__":
    import sys
    data = build()
    OUT.mkdir(parents=True,exist_ok=True)
    if "--audit" in sys.argv:
        audit_sources(data)
    payload=json.dumps(data,ensure_ascii=False,indent=2)
    (OUT/"catalog.json").write_text(payload+"\n",encoding="utf8")
    template=Path(__file__).with_name("careers.html").read_text(encoding="utf8")
    (OUT/"index.html").write_text(template.replace("__CATALOG__",payload.replace("<","\\u003c")),encoding="utf8")
    with (OUT/"comparison.csv").open("w",encoding="utf-8-sig",newline="") as f:
        w=csv.writer(f)
        w.writerow(["교육과정","구분","학교 자료 유형","학교 진로 요약","기존 직접 연결","HAR 직무군","세부 직무 후보","대표 업무 예시","NCS 세분류","NCS 능력단위 예시","능력단위 코드","고용24 검색 분류","학교 출처"])
        for p in data["pathways"].values():
            previous=" / ".join(data["legacy"][j]["oldName"] for j in p["oldJobIds"]) or "없음"
            for k in p["roleIds"] or [None]:
                role=data["roles"].get(k,{})
                w.writerow([p["name"],p["kind"],p["basis"],p["destinations"],previous,
                            *[role.get(field,"") for field in ("family","name","task","ncsName","exampleUnit","unitCode","work24Group")],p["source"]])
    print("Verified",len(data["pathways"]),"programmes,",len(data["roles"]),"roles,",len(data["legacy"]),"legacy jobs")
