"""부산 정비사업 단계별 소요기간 생존분석 (numpy만 사용).
사용: python survival.py zones.csv
shortcut: Cox는 Breslow 동점 처리, 표준오차는 정보행렬 역행렬. 표본이 커지거나 시간가변 변수가 필요하면 lifelines로 교체.
"""
import csv, sys, math
from datetime import date
import numpy as np

TODAY = date(2026, 12, 28)
STEPS = [("c", "d", "조합설립→사업시행인가"), ("d", "e", "사업시행인가→관리처분인가"),
         ("e", "f", "관리처분인가→착공"), ("c", "f", "조합설립→착공")]
ORDER = "abcdefg"


def d(s):
    try:
        y, m, dd = map(int, s.split("-"))
        x = date(y, m, dd)
        return x if date(1990, 1, 1) <= x <= TODAY else None
    except Exception:
        return None


def spells(rows, x, y):
    """(기간, 사건여부, row). 끝 날짜가 없으면 조회일에서 중도절단.
    뺀 것: 순서가 뒤바뀐 날짜, 해제 구역, 끝 날짜는 없는데 그 뒤 단계 날짜는 있는 구역(입력 누락)."""
    out, dropped = [], 0
    for r in rows:
        s, e = d(r[x]), d(r[y])
        if not s:
            continue
        later = any(d(r[k]) for k in ORDER[ORDER.index(y) + 1:])
        if e:
            if e < s:
                dropped += 1
                continue
            out.append(((e - s).days / 365.25, 1, r))
        elif r["st"] == "해제" or later or r["st"] in ("준공", "이전고시", "조합해산"):
            dropped += 1
        else:
            out.append(((TODAY - s).days / 365.25, 0, r))
    return out, dropped


def km(t, e):
    """Kaplan-Meier. 반환: [(시점, 생존확률)]"""
    t, e = np.asarray(t, float), np.asarray(e, int)
    s, curve = 1.0, []
    for u in np.unique(t[e == 1]):
        n = (t >= u).sum()
        s *= 1 - ((t == u) & (e == 1)).sum() / n
        curve.append((u, s))
    return curve


def km_at(curve, x):
    s = 1.0
    for u, v in curve:
        if u <= x:
            s = v
    return s


def km_median(curve):
    for u, v in curve:
        if v <= 0.5:
            return u
    return None  # 절반이 아직 안 끝남


def cox(X, t, e, iters=50):
    """Cox 비례위험 (Breslow). 반환: beta, se"""
    X, t, e = np.asarray(X, float), np.asarray(t, float), np.asarray(e, int)
    b = np.zeros(X.shape[1])
    for _ in range(iters):
        g, H = np.zeros_like(b), np.zeros((len(b), len(b)))
        w = np.exp(X @ b)
        for i in np.where(e == 1)[0]:
            R = t >= t[i]
            sw = w[R].sum()
            m = (w[R, None] * X[R]).sum(0) / sw
            g += X[i] - m
            H += (w[R, None, None] * X[R, :, None] * X[R, None, :]).sum(0) / sw - np.outer(m, m)
        step = np.linalg.solve(H + 1e-9 * np.eye(len(b)), g)
        b += step
        if np.abs(step).max() < 1e-8:
            break
    return b, np.sqrt(np.diag(np.linalg.inv(H + 1e-9 * np.eye(len(b)))))


def cindex(risk, t, e):
    """위험점수가 높을수록 먼저 끝나는지. 0.5 = 무작위."""
    num = den = 0.0
    for i in range(len(t)):
        if e[i] != 1:
            continue
        for j in range(len(t)):
            if t[j] > t[i]:
                den += 1
                num += 1 if risk[i] > risk[j] else 0.5 if risk[i] == risk[j] else 0
    return num / den if den else float("nan")


def selfcheck():
    rng = np.random.default_rng(0)
    X = rng.normal(size=(2000, 2))
    t = rng.exponential(1 / np.exp(X @ np.array([0.7, -0.4])))
    c = rng.exponential(2.0, 2000)
    b, _ = cox(X, np.minimum(t, c), (t <= c).astype(int))
    assert abs(b[0] - 0.7) < 0.1 and abs(b[1] + 0.4) < 0.1, b
    assert km_median(km([1, 2, 3, 4], [1, 1, 1, 1])) == 2
    assert abs(km_at(km([1, 2, 3], [1, 0, 1]), 2.5) - 2 / 3) < 1e-9  # 중도절단은 위험집합에서만 빠짐


def fnum(s):
    try:
        v = float(str(s).replace(",", "").strip())
        return v if v > 0 else None
    except Exception:
        return None


def describe(label, sp):
    if len(sp) < 5:
        return f"| {label} | {len(sp)} | - | - | - | - |"
    t, e = [s[0] for s in sp], [s[1] for s in sp]
    c = km(t, e)
    med = km_median(c)
    return (f"| {label} | {len(sp)} | {sum(e)} | {'%.1f년' % med if med else '절반 미완료'} | "
            f"{km_at(c, 5) * 100:.0f}% | {km_at(c, 10) * 100:.0f}% |")


def main(path):
    selfcheck()
    rows = list(csv.DictReader(open(path, encoding="utf-8-sig")))
    print(f"구역 {len(rows)}곳 (조회일 {TODAY})\n")
    for x, y, lab in STEPS:
        sp, dropped = spells(rows, x, y)
        print(f"## {lab}  (분석 {len(sp)}곳, 제외 {dropped}곳)")
        print("| 집단 | 구역 | 완료 | 중앙값 | 5년 뒤 미완료 | 10년 뒤 미완료 |\n|---|--:|--:|--:|--:|--:|")
        print(describe("전체", sp))
        for typ in ("재개발", "재건축", "가로주택", "소규모재건축"):
            print(describe(typ, [s for s in sp if s[2]["type"] == typ]))
        rd = [s for s in sp if s[2]["type"] == "재개발"]
        print(describe("재개발·원도심", [s for s in rd if s[2]["old"] == "1"]))
        print(describe("재개발·그 밖", [s for s in rd if s[2]["old"] != "1"]))
        for lo, hi, nm in ((1990, 2009, "~2009 시작"), (2010, 2017, "2010~2017 시작"), (2018, 2026, "2018~ 시작")):
            print(describe("재개발·" + nm, [s for s in rd if lo <= d(s[2][x]).year <= hi]))
        # Cox: 재개발만, 면적이 있는 구역
        use = [s for s in rd if fnum(s[2]["area"])]
        if len(use) >= 30 and sum(s[1] for s in use) >= 20:
            names = ["원도심", "log(구역면적)", "2010~2017 시작", "2018~ 시작"]
            X = np.array([[float(s[2]["old"] == "1"), math.log(fnum(s[2]["area"])),
                           float(2010 <= d(s[2][x]).year <= 2017), float(d(s[2][x]).year >= 2018)] for s in use])
            X[:, 1] -= X[:, 1].mean()
            t, e = np.array([s[0] for s in use]), np.array([s[1] for s in use])
            b, se = cox(X, t, e)
            print(f"\nCox 모형 (재개발 {len(use)}곳, 완료 {e.sum()}곳). 위험비 1 미만 = 더 느림")
            print("| 변수 | 위험비 | 95% 신뢰구간 |\n|---|--:|--:|")
            for n_, bi, si in zip(names, b, se):
                print(f"| {n_} | {math.exp(bi):.2f} | {math.exp(bi - 1.96 * si):.2f}~{math.exp(bi + 1.96 * si):.2f} |")
            # 5겹 교차검증 c-index
            idx = np.random.default_rng(1).permutation(len(use))
            risk = np.zeros(len(use))
            for k in range(5):
                te = idx[k::5]
                tr = np.setdiff1d(idx, te)
                bk, _ = cox(X[tr], t[tr], e[tr])
                risk[te] = X[te] @ bk
            print(f"교차검증 c-index: {cindex(risk, t, e):.2f} (0.5 = 무작위, 1 = 완벽)")
        print()


if __name__ == "__main__":
    main(sys.argv[1])
