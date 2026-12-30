#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
부산광역시 정비구역 지연 리스크 베이스라인 모델링 (재현 스크립트, seed=42)

입력
  - downloads/busan_redevelopment_milestones.csv (433개 구역 × 34컬럼)
  - downloads/busan_redevelopment_events_long.csv (원본 추진경과 이벤트 4,298행)

핵심 원칙
  1) 실제 CSV에 존재하는 값만 사용한다. (경사도·시세·고령화율 등 외부/추정 변수 생성 금지)
  2) 기준 시점(start) 이후 정보는 피처로 쓰지 않는다. (target leakage 방지)
     - 사용 금지: current_stage(최종 상태), *_latest_change(미래 변경일), raw_stage_count(전체 이력 수),
       그리고 기준 시점 이후의 이벤트. 기준 시점 이전 이벤트 수/변경 수만 피처로 사용.
  3) 진행 중 구역은 우측 중도절단(right-censored)으로 생존분석(Kaplan-Meier, CoxPH, RSF, GBSA)에 포함.
  4) 단계 순서 역전(note에 '단계 순서 역전') 18개 구역은 1차 분석에서 제외하고 민감도 분석에서 포함 비교.
  5) 지연 정의: 기준 시점으로부터 48개월(4년) 안에 사업시행계획인가에 도달하지 못함.

산출물
  - downloads/busan_redevelopment_predictions.csv      (구역별 1행, UTF-8-SIG)
  - downloads/busan_redevelopment_predictions_long.csv (구간 A/B별 1행, 보충)
  - downloads/busan_redevelopment_charts.png           (2×2 대시보드)
  - downloads/busan_redevelopment_metrics.json         (모든 수치 재현용)
  - downloads/busan_redevelopment_modeling_report.md   (리포트는 별도 작성)

실행
  python3 projects/busan-redevelopment/train_baseline.py
"""
from __future__ import annotations

import json
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from lifelines import CoxPHFitter, KaplanMeierFitter
from lifelines.statistics import multivariate_logrank_test

from sklearn.model_selection import StratifiedKFold, KFold
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import (
    RandomForestClassifier,
    RandomForestRegressor,
    HistGradientBoostingClassifier,
    HistGradientBoostingRegressor,
)
from sklearn.metrics import roc_auc_score, average_precision_score, mean_absolute_error

from sksurv.ensemble import RandomSurvivalForest, GradientBoostingSurvivalAnalysis
from sksurv.metrics import concordance_index_censored, cumulative_dynamic_auc
from sksurv.util import Surv

try:  # 선택적
    from xgboost import XGBClassifier, XGBRegressor
    HAS_XGB = True
except Exception:  # pragma: no cover
    HAS_XGB = False

warnings.filterwarnings("ignore")

# ----------------------------------------------------------------------------
# 설정
# ----------------------------------------------------------------------------
SEED = 42
CUTOFF = pd.Timestamp("2026-12-30")   # 수집 기준일 (KST)
HORIZON = 48.0                        # 지연 기준: 48개월(4년)
N_SPLITS = 5
N_BOOT = 100                          # 최종 모델 리스크 점수 부트스트랩 횟수
N_PERM = 20                           # 순열 중요도 반복
COX_PENALTY = 0.1

ROOT = Path(__file__).resolve().parents[2]
DOWNLOADS = ROOT / "downloads"
PROJECT_DIR = Path(__file__).resolve().parent
MS_PATH = DOWNLOADS / "busan_redevelopment_milestones.csv"
EV_PATH = DOWNLOADS / "busan_redevelopment_events_long.csv"

PRE_STAGES = {
    "예정구역지정", "정비계획 수립 및 정비구역 지정", "추진위원회 구성",
    "조합설립인가", "주민 합의체 구성", "건축심의 및 통합심의",
}
TERM_STAGES = {"해제", "조합해산"}

# 위험 구간 (48개월 내 사업시행계획인가 미도달 확률, 0~100)
RISK_BANDS = [(0.0, 20.0, "낮음"), (20.0, 35.0, "보통"), (35.0, 55.0, "높음"), (55.0, 100.01, "매우높음")]

# 설계 행렬 피처 그룹
GROUP_LABELS = {
    "district": "구·군",
    "project_type": "사업유형",
    "start_year": "기준연도(시대)",
    "prior_gap": "예정구역→구역지정 기간",
    "committee_prior": "추진위 선행 여부·기간",
    "prior_changes": "기준시점 이전 변경인가 수",
    "prior_events": "기준시점 이전 추진이력 수",
}


def group_labels(kind: str) -> dict:
    lab = dict(GROUP_LABELS)
    lab["prior_gap"] = "예정구역→구역지정 기간" if kind == "A" else "구역지정→조합설립 기간"
    return lab


# ----------------------------------------------------------------------------
# 1. 데이터 로드·정제
# ----------------------------------------------------------------------------
def load_data():
    ms = pd.read_csv(MS_PATH, encoding="utf-8-sig")
    ev = pd.read_csv(EV_PATH, encoding="utf-8-sig")
    for c in [c for c in ms.columns if c.endswith("_date")]:
        ms[c] = pd.to_datetime(ms[c], errors="coerce")
    ms["is_reversal"] = ms["note"].fillna("").str.contains("단계 순서 역전")
    ms["is_unused"] = ms["usage_status"].eq("미사용")

    ev["date"] = pd.to_datetime(ev["date_iso"], errors="coerce")
    ev = ev[(ev["valid_date"] == "Y") & (ev["counted_in_milestone"] == "Y") & ev["date"].notna()].copy()
    t = ev["event_title"].fillna("")
    # 변경/정정/재고시, 그리고 '착공신고'를 제외한 신고류를 변경 이벤트로 정의
    ev["is_change"] = t.str.contains("변경|정정|재고시") | (t.str.contains("신고") & ~t.str.contains("착공신고"))
    return ms, ev


def build_cohort_rows(ms: pd.DataFrame, start_col: str) -> pd.DataFrame:
    """start_col(구역지정일 또는 조합설립일)이 있는 구역 전체에 대해 상태·기간을 계산."""
    d = ms[ms[start_col].notna()].copy()
    d["start_date"] = d[start_col]
    d["event"] = d["project_implementation_date"].notna().astype(int)
    d["dur"] = np.nan
    ev_mask = d["event"] == 1
    d.loc[ev_mask, "dur"] = (d.loc[ev_mask, "project_implementation_date"] - d.loc[ev_mask, "start_date"]).dt.days / 30.44
    d["status"] = np.select(
        [ev_mask, d["current_stage"].isin(TERM_STAGES), d["current_stage"].isin(PRE_STAGES)],
        ["event", "terminated", "censored"],
        default="inconsistent",
    )
    cens = d["status"] == "censored"
    d.loc[cens, "dur"] = (CUTOFF - d.loc[cens, "start_date"]).dt.days / 30.44
    d["excluded_reason"] = ""
    d.loc[d["is_reversal"], "excluded_reason"] = "순서 역전 이상치"
    d.loc[(d["excluded_reason"] == "") & (d["status"] == "terminated"), "excluded_reason"] = "사업시행계획인가 전 해제·조합해산"
    d.loc[(d["excluded_reason"] == "") & (d["status"] == "inconsistent"), "excluded_reason"] = "사업시행계획인가 일자 누락(원본)"
    d.loc[(d["excluded_reason"] == "") & (d["dur"] <= 0), "excluded_reason"] = "비양수 기간"
    d["exclude_primary"] = d["excluded_reason"] != ""
    return d


# ----------------------------------------------------------------------------
# 2. 피처 엔지니어링 (기준 시점 이전 정보만)
# ----------------------------------------------------------------------------
def build_feature_matrix(
    df_all: pd.DataFrame, df_train: pd.DataFrame, ev: pd.DataFrame, kind: str
):
    """df_all(채점 대상, 비역전 start 보유)에 대해 설계 행렬을 만들고, 기준범주·희소범주는 df_train 기준."""
    byev = {k: g for k, g in ev.groupby("area_id")}
    X = pd.DataFrame(index=df_all.index)
    X["start_year"] = df_all["start_date"].dt.year.astype(float)

    if kind == "A":
        has_dp = df_all["designated_plan_date"].notna() & (df_all["designated_plan_date"] <= df_all["start_date"])
        X["has_designated_plan"] = has_dp.astype(float)
        X["gap_designated_to_start_m"] = np.where(
            has_dp, (df_all["start_date"] - df_all["designated_plan_date"]).dt.days / 30.44, 0.0
        )
        prior_gap_cols = ["has_designated_plan", "gap_designated_to_start_m"]
    else:
        has_z = df_all["zone_designation_date"].notna() & (df_all["zone_designation_date"] <= df_all["start_date"])
        X["has_zone"] = has_z.astype(float)
        X["gap_zone_to_start_m"] = np.where(
            has_z, (df_all["start_date"] - df_all["zone_designation_date"]).dt.days / 30.44, 0.0
        )
        prior_gap_cols = ["has_zone", "gap_zone_to_start_m"]

    cb = df_all["committee_approval_date"].notna() & (df_all["committee_approval_date"] <= df_all["start_date"])
    X["committee_before_start"] = cb.astype(float)
    X["gap_committee_to_start_m"] = np.where(
        cb, (df_all["start_date"] - df_all["committee_approval_date"]).dt.days / 30.44, 0.0
    )

    # 기준 시점 이전 이벤트/변경 이벤트 수 (기준 시점 이후 정보 절대 미포함)
    pe, pc = [], []
    for aid, s in zip(df_all["area_id"], df_all["start_date"]):
        g = byev.get(aid)
        if g is None:
            pe.append(0)
            pc.append(0)
        else:
            p = g[g["date"] <= s]
            pe.append(int(len(p)))
            pc.append(int(p["is_change"].sum()))
    X["prior_event_count"] = np.asarray(pe, dtype=float)
    X["prior_change_count"] = np.asarray(pc, dtype=float)

    # 구·군: 학습 표본에서 5개 미만인 희소 구·군은 '기타'로 묶음
    dc = df_train["district"].value_counts()
    rare = sorted(dc[dc < 5].index.tolist())
    d_all = df_all["district"].where(~df_all["district"].isin(rare), "기타")
    d_train = df_train["district"].where(~df_train["district"].isin(rare), "기타")
    levels_d = sorted(d_train.unique().tolist())
    ref_d = d_train.value_counts().idxmax()
    # 학습에 없는 값은 기타로
    d_all = d_all.where(d_all.isin(levels_d), "기타" if "기타" in levels_d else d_all)
    for lv in levels_d:
        if lv == ref_d:
            continue
        col = f"district_{lv}"
        if (d_train == lv).any():
            X[col] = (d_all == lv).astype(float)

    # 사업유형: B에서는 소규모재개발(6개 구역, 완료 0)을 소규모재건축과 묶어 '소규모재건축·재개발'
    if kind == "B":
        t_all = df_all["project_type"].replace({"소규모재개발": "소규모재건축·재개발", "소규모재건축": "소규모재건축·재개발"})
        t_train = df_train["project_type"].replace({"소규모재개발": "소규모재건축·재개발", "소규모재건축": "소규모재건축·재개발"})
    else:
        t_all, t_train = df_all["project_type"], df_train["project_type"]
    levels_t = sorted(t_train.unique().tolist())
    ref_t = t_train.value_counts().idxmax()
    for lv in levels_t:
        if lv == ref_t:
            continue
        col = f"type_{lv}"
        if (t_train == lv).any():
            X[col] = (t_all == lv).astype(float)

    numeric_cols = [
        "start_year", "prior_event_count", "prior_change_count",
        "committee_before_start", "gap_committee_to_start_m",
    ] + prior_gap_cols
    district_cols = [c for c in X.columns if c.startswith("district_")]
    type_cols = [c for c in X.columns if c.startswith("type_")]
    groups = {
        "district": district_cols,
        "project_type": type_cols,
        "start_year": ["start_year"],
        "prior_gap": prior_gap_cols,
        "committee_prior": ["committee_before_start", "gap_committee_to_start_m"],
        "prior_changes": ["prior_change_count"],
        "prior_events": ["prior_event_count"],
    }
    meta = {
        "numeric_cols": numeric_cols,
        "district_cols": district_cols,
        "type_cols": type_cols,
        "groups": groups,
        "ref_district": ref_d,
        "ref_type": ref_t,
        "rare_districts": rare,
        "district_levels": levels_d,
        "type_levels": levels_t,
    }
    return X, meta


def standardize_with_train(X_all: pd.DataFrame, train_index, numeric_cols):
    Xs = X_all.copy()
    tr = X_all.loc[train_index]
    for c in numeric_cols:
        mu, sd = float(tr[c].mean()), float(tr[c].std(ddof=0))
        if sd < 1e-12:
            sd = 1.0
        Xs[c] = (Xs[c] - mu) / sd
    return Xs


def prepare_dataset(ms, ev, kind, include_reversal=False, exclude_unused=False):
    start_col = "zone_designation_date" if kind == "A" else "union_establishment_date"
    rows = build_cohort_rows(ms, start_col)
    if not include_reversal:
        rows = rows[~rows["is_reversal"]]
    if exclude_unused:
        rows = rows[~rows["is_unused"]]
    scoring = rows.copy()
    train = rows[rows["status"].isin(["event", "censored"]) & (rows["dur"] > 0)].copy()
    X_all, meta = build_feature_matrix(scoring, train, ev, kind)
    X_all_std = standardize_with_train(X_all, train.index, meta["numeric_cols"])
    return scoring, train, X_all_std, meta


# ----------------------------------------------------------------------------
# 3. 모델 유틸
# ----------------------------------------------------------------------------
def make_cox_df(X: pd.DataFrame, dur, evt):
    d = X.copy()
    d["_t"] = np.asarray(dur, dtype=float)
    d["_e"] = np.asarray(evt, dtype=int)
    return d


def fit_model(name: str, X: pd.DataFrame, dur, evt):
    """name in {'CoxPH','RSF','GBSA'}"""
    if name == "CoxPH":
        keep = [c for c in X.columns if X[c].nunique() > 1]
        cph = CoxPHFitter(penalizer=COX_PENALTY, l1_ratio=0.0)
        cph.fit(make_cox_df(X[keep], dur, evt), duration_col="_t", event_col="_e")
        cph._keep_cols = keep
        return cph
    if name == "RSF":
        m = RandomSurvivalForest(
            n_estimators=300, min_samples_leaf=5, min_samples_split=10,
            max_features="sqrt", n_jobs=1, random_state=SEED,
        )
        m.fit(X.values.astype(float), Surv.from_arrays(np.asarray(evt, bool), np.asarray(dur, float)))
        return m
    if name == "GBSA":
        m = GradientBoostingSurvivalAnalysis(
            n_estimators=150, learning_rate=0.05, max_depth=2, min_samples_leaf=8,
            subsample=0.8, random_state=SEED,
        )
        m.fit(X.values.astype(float), Surv.from_arrays(np.asarray(evt, bool), np.asarray(dur, float)))
        return m
    raise ValueError(name)


def predict_risk(model, name: str, X: pd.DataFrame) -> np.ndarray:
    """위험 점수(높을수록 사업시행계획인가 도달이 느림/위험)."""
    if name == "CoxPH":
        return model.predict_partial_hazard(X[model._keep_cols]).values.astype(float)
    return np.asarray(model.predict(X.values.astype(float)), dtype=float)


def predict_risk_at_horizon(model, name: str, X: pd.DataFrame, horizon: float = HORIZON) -> np.ndarray:
    """P(T > horizon) = 1 - S(horizon), 0~1."""
    if name == "CoxPH":
        sf = model.predict_survival_function(X[model._keep_cols], times=[horizon])
        return 1.0 - sf.iloc[0].values.astype(float)
    sf = model.predict_survival_function(X.values.astype(float), return_array=True)
    times = np.asarray(model.unique_times_, dtype=float)
    idx = np.searchsorted(times, horizon, side="right") - 1
    if idx < 0:
        return np.zeros(len(X))
    return 1.0 - sf[:, idx].astype(float)


def cindex(evt, dur, risk):
    return float(concordance_index_censored(np.asarray(evt, bool), np.asarray(dur, float), np.asarray(risk, float))[0])


def make_survival_folds(train: pd.DataFrame) -> list:
    evt = train["event"].values.astype(bool)
    strat = pd.Series(evt.astype(str) + "_" + train["project_type"].values)
    if strat.value_counts().min() < 5:
        strat = pd.Series(evt.astype(str))
    skf = StratifiedKFold(n_splits=N_SPLITS, shuffle=True, random_state=SEED)
    return list(skf.split(np.zeros(len(train)), strat))


# ----------------------------------------------------------------------------
# 4. 교차검증
# ----------------------------------------------------------------------------
def run_survival_cv(train, X, folds, compute_tauc=True):
    dur = train["dur"].values.astype(float)
    evt = train["event"].values.astype(bool)
    y = Surv.from_arrays(evt, dur)
    out = {}
    for name in ["CoxPH", "RSF", "GBSA"]:
        cs, aucs = [], []
        for tr, te in folds:
            Xtr = X.iloc[tr].reset_index(drop=True)
            Xte = X.iloc[te].reset_index(drop=True)
            m = fit_model(name, Xtr, dur[tr], evt[tr])
            risk = predict_risk(m, name, Xte)
            cs.append(cindex(evt[te], dur[te], risk))
            if compute_tauc:
                try:
                    est = predict_risk_at_horizon(m, name, Xte, HORIZON)
                    a, _ = cumulative_dynamic_auc(y[tr], y[te], est, times=[HORIZON])
                    aucs.append(float(a[0]))
                except Exception:
                    aucs.append(np.nan)
        out[name] = {
            "c_index_mean": float(np.mean(cs)),
            "c_index_std": float(np.std(cs)),
            "c_index_folds": [float(x) for x in cs],
            "tauc48_mean": float(np.nanmean(aucs)) if compute_tauc and len(aucs) else None,
        }
    # 단순 기준선: 사업유형만 사용한 Cox (완전 비벌점)
    tcols = [c for c in X.columns if c.startswith("type_")]
    cs = []
    for tr, te in folds:
        if not tcols:
            cs.append(0.5)
            continue
        Xtr = X.iloc[tr][tcols].reset_index(drop=True)
        Xte = X.iloc[te][tcols].reset_index(drop=True)
        keep = [c for c in tcols if Xtr[c].nunique() > 1]
        if not keep:
            cs.append(0.5)
            continue
        try:
            cph = CoxPHFitter(penalizer=0.0)
            cph.fit(make_cox_df(Xtr[keep], dur[tr], evt[tr]), duration_col="_t", event_col="_e")
            risk = cph.predict_partial_hazard(Xte[keep]).values
            cs.append(cindex(evt[te], dur[te], risk))
        except Exception:
            cs.append(0.5)
    out["type_only_cox"] = {"c_index_mean": float(np.mean(cs)), "c_index_std": float(np.std(cs))}
    return out


def run_classification_cv(comp, Xc):
    """완료 구역만 대상: 48개월 초과 지연 여부(1=지연)."""
    y = (comp["dur"].values > HORIZON).astype(int)
    folds = list(StratifiedKFold(n_splits=N_SPLITS, shuffle=True, random_state=SEED).split(np.zeros(len(y)), y))
    specs = []
    specs.append(("LogReg", lambda: LogisticRegression(max_iter=5000, C=1.0, class_weight="balanced"), False))
    specs.append(("RF", lambda: RandomForestClassifier(
        n_estimators=300, min_samples_leaf=4, max_features="sqrt",
        random_state=SEED, n_jobs=1, class_weight="balanced"), False))
    specs.append(("HGB", lambda: HistGradientBoostingClassifier(
        max_iter=200, learning_rate=0.05, max_leaf_nodes=15, min_samples_leaf=10,
        l2_regularization=1.0, random_state=SEED), False))
    if HAS_XGB:
        specs.append(("XGB", lambda: XGBClassifier(
            n_estimators=200, max_depth=3, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8,
            reg_lambda=1.0, min_child_weight=3, eval_metric="logloss", random_state=SEED, n_jobs=2), True))

    out = {}
    for name, fac, as_np in specs:
        aucs, aps = [], []
        for tr, te in folds:
            Xtr = Xc.iloc[tr].values.astype(float) if as_np else Xc.iloc[tr]
            Xte = Xc.iloc[te].values.astype(float) if as_np else Xc.iloc[te]
            m = fac()
            m.fit(Xtr, y[tr])
            p = m.predict_proba(Xte)[:, 1]
            aucs.append(roc_auc_score(y[te], p))
            aps.append(average_precision_score(y[te], p))
        out[name] = {
            "roc_auc_mean": float(np.mean(aucs)), "roc_auc_std": float(np.std(aucs)),
            "pr_auc_mean": float(np.mean(aps)),
            "folds": [float(x) for x in aucs],
        }
    # 사업유형 단독 로지스틱 기준선
    tcols = [c for c in Xc.columns if c.startswith("type_")]
    aucs = []
    for tr, te in folds:
        if not tcols:
            aucs.append(0.5)
            continue
        m = LogisticRegression(max_iter=2000, class_weight="balanced")
        m.fit(Xc.iloc[tr][tcols], y[tr])
        p = m.predict_proba(Xc.iloc[te][tcols])[:, 1]
        aucs.append(roc_auc_score(y[te], p))
    out["type_only_logreg"] = {"roc_auc_mean": float(np.mean(aucs))}
    out["_meta"] = {"n": int(len(y)), "n_delayed": int(y.sum()), "n_ontime": int((1 - y).sum())}
    return out


def run_regression_cv(comp, Xc):
    """완료 구역만 대상: 소요 개월 수 회귀 (MAE)."""
    y = comp["dur"].values.astype(float)
    folds = list(KFold(n_splits=N_SPLITS, shuffle=True, random_state=SEED).split(np.zeros(len(y))))
    med_maes, mean_maes = [], []
    specs = [
        ("RF", lambda: RandomForestRegressor(
            n_estimators=300, min_samples_leaf=4, max_features="sqrt", random_state=SEED, n_jobs=1), False),
        ("HGB", lambda: HistGradientBoostingRegressor(
            max_iter=200, learning_rate=0.05, max_leaf_nodes=15, min_samples_leaf=10,
            l2_regularization=1.0, random_state=SEED), False),
    ]
    if HAS_XGB:
        specs.append(("XGB", lambda: XGBRegressor(
            n_estimators=200, max_depth=3, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8,
            reg_lambda=1.0, min_child_weight=3, random_state=SEED, n_jobs=2), True))
    out = {name: [] for name, _, _ in specs}
    for tr, te in folds:
        med_maes.append(mean_absolute_error(y[te], np.full(len(te), np.median(y[tr]))))
        mean_maes.append(mean_absolute_error(y[te], np.full(len(te), np.mean(y[tr]))))
        for name, fac, as_np in specs:
            Xtr = Xc.iloc[tr].values.astype(float) if as_np else Xc.iloc[tr]
            Xte = Xc.iloc[te].values.astype(float) if as_np else Xc.iloc[te]
            m = fac()
            m.fit(Xtr, y[tr])
            out[name].append(mean_absolute_error(y[te], m.predict(Xte)))
    med_base = float(np.mean(med_maes))
    res = {
        "baseline_median_mae": med_base, "baseline_median_mae_std": float(np.std(med_maes)),
        "baseline_mean_mae": float(np.mean(mean_maes)),
        "models": {},
    }
    for name, vals in out.items():
        res["models"][name] = {
            "mae_mean": float(np.mean(vals)), "mae_std": float(np.std(vals)),
            "improvement_vs_median_pct": float((1 - np.mean(vals) / med_base) * 100.0),
            "folds": [float(v) for v in vals],
        }
    return res


def permutation_importance(model, name, X, dur, evt, groups, n_repeats=N_PERM):
    base = cindex(evt, dur, predict_risk(model, name, X))
    rng = np.random.default_rng(SEED)
    out = []
    for g, cols in groups.items():
        cols = [c for c in cols if c in X.columns]
        if not cols:
            continue
        drops = []
        for _ in range(n_repeats):
            Xp = X.copy()
            idx = rng.permutation(len(X))
            Xp[cols] = X[cols].values[idx]
            try:
                r = predict_risk(model, name, Xp)
                drops.append(base - cindex(evt, dur, r))
            except Exception:
                pass
        out.append({
            "group": g, "label": g,
            "importance_cindex_drop_mean": float(np.mean(drops)) if drops else 0.0,
            "importance_std": float(np.std(drops)) if drops else 0.0,
            "baseline_cindex": base,
        })
    out.sort(key=lambda x: x["importance_cindex_drop_mean"], reverse=True)
    return out


# ----------------------------------------------------------------------------
# 5. 위험 점수·부트스트랩·기여 요인
# ----------------------------------------------------------------------------
def bootstrap_risk_ci(name, X_train, dur, evt, X_score, n_boot=N_BOOT):
    rng = np.random.default_rng(SEED)
    n = len(X_train)
    preds = []
    for _ in range(n_boot):
        idx = rng.integers(0, n, n)
        if np.asarray(evt)[idx].sum() < 2:
            continue
        try:
            m = fit_model(name, X_train.iloc[idx].reset_index(drop=True), np.asarray(dur)[idx], np.asarray(evt)[idx])
            preds.append(predict_risk_at_horizon(m, name, X_score))
        except Exception:
            continue
    if not preds:
        return np.full(len(X_score), np.nan), np.full(len(X_score), np.nan), 0
    arr = np.vstack(preds)
    return np.percentile(arr, 2.5, axis=0), np.percentile(arr, 97.5, axis=0), len(preds)


def cox_top_factors(cph: CoxPHFitter, X_score: pd.DataFrame, meta: dict, kind: str):
    """Cox 계수(사업시행 인가 도달 hazard) → 지연위험 기여 = -(β·x). 기준: 수치는 표준화값/더미 기준범주 대비."""
    keep = cph._keep_cols
    coef = cph.params_
    groups = meta["groups"]
    labels = group_labels(kind)
    contrib = pd.DataFrame(index=X_score.index)
    for g, cols in groups.items():
        cols = [c for c in cols if c in keep]
        if not cols:
            contrib[g] = 0.0
            continue
        # 지연 위험이 커지는 방향(+) = hazard가 낮아지는 방향(-)
        contrib[g] = -(X_score[cols].values * coef[cols].values).sum(axis=1)
    out = []
    for i in range(len(X_score)):
        row = contrib.iloc[i]
        order = row.abs().sort_values(ascending=False).index
        parts = []
        for g in order:
            v = float(row[g])
            if abs(v) < 1e-9:
                continue
            arrow = "지연위험↑" if v > 0 else "지연위험↓"
            parts.append(f"{labels.get(g, g)} {arrow}({v:+.2f})")
            if len(parts) >= 2:
                break
        if not parts:
            parts.append("뚜렷한 기여 요인 없음")
        out.append(" · ".join(parts))
    return out, contrib


def final_model_group_attribution(model, name, X_all, meta, kind):
    """최종 모델 기준, 각 피처 그룹을 기준값(표준화 0=학습 평균, 더미 0=기준 범주)으로 되돌렸을 때의
    위험확률(%p) 변화. +면 지연위험을 높이는 요인, -면 낮추는 요인."""
    labels = group_labels(kind)
    base = predict_risk_at_horizon(model, name, X_all) * 100.0
    attr = pd.DataFrame(index=X_all.index)
    for g, cols in meta["groups"].items():
        cols = [c for c in cols if c in X_all.columns]
        if not cols:
            attr[g] = 0.0
            continue
        X0 = X_all.copy()
        X0[cols] = 0.0
        attr[g] = base - predict_risk_at_horizon(model, name, X0) * 100.0
    out = []
    for i in range(len(X_all)):
        row = attr.iloc[i]
        order = row.abs().sort_values(ascending=False).index
        parts = []
        for g in order:
            v = float(row[g])
            if abs(v) < 0.05:
                continue
            arrow = "지연위험↑" if v > 0 else "지연위험↓"
            parts.append(f"{labels.get(g, g)} {arrow}({v:+.1f}%p)")
            if len(parts) >= 2:
                break
        if not parts:
            parts.append("기준값 대비 뚜렷한 기여 없음")
        out.append(" · ".join(parts))
    return out, attr


def assign_band(score):
    if pd.isna(score):
        return ""
    for lo, hi, name in RISK_BANDS:
        if lo <= score < hi:
            return name
    return RISK_BANDS[-1][2]


def recommend(score, project_type, status=None, elapsed=None, in_model=None):
    """규칙 기반 참고 진단 (경사도·시세 미반영 베이스라인 MVP)."""
    large = project_type in ("재개발", "재건축")
    if status == "terminated":
        return "공공참여 검토", "사업시행계획인가 전 해제·조합해산 → 재추진 시 공공지원(공공참여) 검토"
    if pd.isna(score):
        return "진단 보류", "기준단계(구역지정·조합설립) 일자 없음 → 베이스라인 모델 적용 불가"
    if status == "inconsistent":
        return "진단 보류", "사업시행계획인가 일자 누락(원본) → 실적 검증 불가, 참고 점수만 제시"
    stalled = (elapsed is not None) and np.isfinite(elapsed) and elapsed >= 120.0 and in_model == "Y"
    if score >= 55.0 or stalled:
        reason = "4년 내 미도달 확률 55% 이상" if score >= 55.0 else "기준단계 후 10년 이상 경과(장기 정체)"
        return "공공참여 검토", reason + " → 공공참여·신속통합기획 등 검토"
    if large:
        if score < 35.0:
            return "전면 재개발 유지", "위험 낮음(4년 내 미도달 확률 <35%) · 대규모 유형"
        return "소규모정비 검토", "위험 보통~높음(35~55%) · 대규모 유형 → 단계 분할·소규모 대안 검토"
    # 소규모 유형
    if score < 55.0:
        return "소규모정비 검토", "소규모 유형 · 위험 55% 미만 → 현행 소규모정비 유지·보완"
    return "공공참여 검토", "소규모 유형 · 위험 55% 이상"


# ----------------------------------------------------------------------------
# 6. EDA·통계 (리포트·차트용)
# ----------------------------------------------------------------------------
def summarize_type(df):
    rows = []
    for ty, sub in df.groupby("project_type"):
        c = sub[sub["event"] == 1]["dur"]
        rows.append({
            "project_type": ty, "n": int(len(sub)), "completed": int(sub["event"].sum()),
            "completion_rate": float(sub["event"].mean()),
            "completed_median": float(c.median()) if len(c) else np.nan,
            "q1": float(c.quantile(0.25)) if len(c) else np.nan,
            "q3": float(c.quantile(0.75)) if len(c) else np.nan,
            "censor_n": int((1 - sub["event"]).sum()),
        })
    return pd.DataFrame(rows).sort_values("completed_median")


def summarize_district(df):
    rows = []
    for d, sub in df.groupby("district"):
        c = sub[sub["event"] == 1]["dur"]
        rows.append({
            "district": d, "n": int(len(sub)), "completed": int(sub["event"].sum()),
            "completion_rate": float(sub["event"].mean()),
            "completed_median": float(c.median()) if len(c) else np.nan,
            "q1": float(c.quantile(0.25)) if len(c) else np.nan,
            "q3": float(c.quantile(0.75)) if len(c) else np.nan,
            "censor_n": int((1 - sub["event"]).sum()),
        })
    return pd.DataFrame(rows).sort_values("completed_median")


def km_stats(df, group_col=None):
    res = {}
    if group_col is None:
        km = KaplanMeierFitter().fit(df["dur"], df["event"])
        res["overall"] = {
            "n": int(len(df)), "events": int(df["event"].sum()),
            "median": float(km.median_survival_time_),
            "s48": float(km.predict(HORIZON)), "s60": float(km.predict(60)),
        }
        return res
    for g, sub in df.groupby(group_col):
        km = KaplanMeierFitter().fit(sub["dur"], sub["event"])
        med = float(km.median_survival_time_)
        res[str(g)] = {
            "n": int(len(sub)), "events": int(sub["event"].sum()),
            "median": med if np.isfinite(med) else None,
            "median_inf": bool(not np.isfinite(med)),
            "s48": float(km.predict(HORIZON)), "s60": float(km.predict(60)),
        }
    lr = multivariate_logrank_test(df["dur"], df[group_col], df["event"])
    res["_logrank_p"] = float(lr.p_value)
    return res


def transition_summary(ms):
    """단계 전이별 소요 기간 (역전 제외, 양수만)."""
    steps = [
        ("designated_plan_date", "zone_designation_date", "예정구역지정→정비구역지정"),
        ("zone_designation_date", "union_establishment_date", "정비구역지정→조합설립인가"),
        ("union_establishment_date", "project_implementation_date", "조합설립인가→사업시행인가"),
        ("project_implementation_date", "management_disposal_date", "사업시행인가→관리처분인가"),
        ("management_disposal_date", "construction_start_date", "관리처분인가→착공"),
        ("construction_start_date", "completion_date", "착공→준공"),
    ]
    rows = []
    for a, b, lab in steps:
        d = ms[~ms["is_reversal"] & ms[a].notna() & ms[b].notna()].copy()
        d["m"] = (d[b] - d[a]).dt.days / 30.44
        d = d[d["m"] > 0]
        rows.append({
            "step": lab, "n": int(len(d)),
            "median": float(d["m"].median()), "q1": float(d["m"].quantile(0.25)),
            "q3": float(d["m"].quantile(0.75)), "mean": float(d["m"].mean()),
        })
    # A 구간 통합
    d = ms[~ms["is_reversal"] & ms["zone_designation_date"].notna() & ms["project_implementation_date"].notna()].copy()
    d["m"] = (d["project_implementation_date"] - d["zone_designation_date"]).dt.days / 30.44
    d = d[d["m"] > 0]
    rows.append({
        "step": "정비구역지정→사업시행인가(A 구간)", "n": int(len(d)),
        "median": float(d["m"].median()), "q1": float(d["m"].quantile(0.25)),
        "q3": float(d["m"].quantile(0.75)), "mean": float(d["m"].mean()),
    })
    return pd.DataFrame(rows)


def change_stats(ev, ms):
    v = ev.copy()
    by_m = v.groupby("milestone_key").agg(events=("is_change", "size"), changes=("is_change", "sum"),
                                          areas=("area_id", "nunique"))
    ch = v[v["is_change"]].groupby("milestone_key").agg(
        areas_with_change=("area_id", "nunique"),
        mean_changes=("is_change", "size"),
    )
    per = v.groupby(["milestone_key", "area_id"])["is_change"].agg(["size", "sum"]).reset_index()
    per = per[per["sum"] > 0]
    dist = per.groupby("milestone_key")["sum"].agg(["count", "median", "mean", "max"])

    ta = v[v["is_change"]].groupby("area_id").size()
    total = {
        "total_change_events": int(v["is_change"].sum()),
        "areas_with_any_change": int(len(ta)),
        "median_changes_among_changed": float(ta.median()) if len(ta) else 0.0,
        "q3_changes_among_changed": float(ta.quantile(0.75)) if len(ta) else 0.0,
        "max_changes": int(ta.max()) if len(ta) else 0,
    }
    rows = []
    for k in by_m.index:
        rows.append({
            "milestone_key": k,
            "events": int(by_m.loc[k, "events"]),
            "change_events": int(by_m.loc[k, "changes"]),
            "areas": int(by_m.loc[k, "areas"]),
            "areas_with_change": int(ch.loc[k, "areas_with_change"]) if k in ch.index else 0,
            "mean_changes_among_changed": float(dist.loc[k, "mean"]) if k in dist.index else 0.0,
            "median_changes_among_changed": float(dist.loc[k, "median"]) if k in dist.index else 0.0,
            "max_changes_among_changed": float(dist.loc[k, "max"]) if k in dist.index else 0.0,
        })
    return pd.DataFrame(rows), total


# ----------------------------------------------------------------------------
# 7. 차트
# ----------------------------------------------------------------------------
def setup_korean_font():
    plt.rcParams["font.family"] = ["Noto Sans CJK KR", "DejaVu Sans"]
    plt.rcParams["axes.unicode_minus"] = False
    plt.rcParams["font.size"] = 10


def make_charts(ms, ev, typeA, typeB, districtA, trans, kind_results, kmB, out_path):
    setup_korean_font()
    fig, axes = plt.subplots(2, 2, figsize=(18.5, 13.5), constrained_layout=True)
    fig.suptitle("부산광역시 정비구역 지연 리스크 베이스라인 대시보드 (2026-12-30 수집 데이터, 48개월 기준)",
                 fontsize=16, fontweight="bold")

    # ① 구별 중앙 소요 기간 (A: 구역지정→사업시행계획인가, 완료 구역)
    ax = axes[0, 0]
    d = districtA.dropna(subset=["completed_median"]).copy()
    d = d[d["completed"] >= 3].sort_values("completed_median")
    y = np.arange(len(d))
    xerr_lo = d["completed_median"] - d["q1"]
    xerr_hi = d["q3"] - d["completed_median"]
    norm = plt.Normalize(d["completed_median"].min(), d["completed_median"].max())
    colors = plt.cm.RdYlGn_r(norm(d["completed_median"].values))
    ax.barh(y, d["completed_median"], xerr=[xerr_lo, xerr_hi], capsize=3, color=colors, edgecolor="#555555", height=0.68)
    for yi, (_, r) in zip(y, d.iterrows()):
        ax.text(r["q3"] + 3.5, yi, f"{r['completed_median']:.1f}개월", va="center", fontsize=9)
    ax.set_yticks(y, [f"{dn} (n={int(cn)})" for dn, cn in zip(d["district"], d["completed"])])
    ax.set_xlabel("완료 구역 중앙 소요 개월 (오차막대: IQR)")
    ax.set_xlim(0, max(d["q3"].max() * 1.22, d["completed_median"].max() * 1.35))
    ax.set_title("① 구별 중앙 소요 기간 — 구역지정→사업시행계획인가 (완료 구역, n≥3)", fontsize=12, fontweight="bold")
    ax.grid(axis="x", alpha=0.3)
    ax.set_axisbelow(True)

    # ② 사업유형별 KM 생존곡선 (B: 조합설립→사업시행계획인가)
    ax = axes[0, 1]
    order = ["재개발", "재건축", "가로주택정비", "소규모(재건축·재개발)"]
    palette = {"재개발": "#1f77b4", "재건축": "#d62728", "가로주택정비": "#2ca02c", "소규모(재건축·재개발)": "#ff7f0e"}
    for ty in order:
        sub = kmB["df"][kmB["df"]["type_grp"] == ty]
        if len(sub) == 0:
            continue
        km = KaplanMeierFitter().fit(sub["dur"], sub["event"])
        sf = km.survival_function_
        med = km.median_survival_time_
        med_txt = f"중앙값 {med:.1f}개월" if np.isfinite(med) else "중앙값 미도달"
        n_ev = int(sub["event"].sum())
        ax.step(sf.index.values, sf.iloc[:, 0].values, where="post", color=palette[ty], lw=2.0,
                label=f"{ty} (n={len(sub)}, 완료 {n_ev}) · {med_txt}")
    ax.axvline(HORIZON, ls="--", color="#666666", lw=1.2)
    ax.text(HORIZON + 2, 0.04, "48개월(4년)", fontsize=9, color="#444444")
    ax.set_xlim(0, 150)
    ax.set_ylim(0, 1.03)
    ax.set_xlabel("조합설립인가 후 경과 개월")
    ax.set_ylabel("사업시행계획인가 미도달 확률 (생존확률)")
    ax.set_title("② 사업유형별 생존곡선 (Kaplan–Meier) — 조합설립→사업시행", fontsize=12, fontweight="bold")
    ax.legend(loc="upper right", fontsize=8.5, framealpha=0.95)
    p_lr = kmB["logrank_p"]
    p_txt = "log-rank p < 0.001" if p_lr < 0.001 else f"log-rank p = {p_lr:.3f}"
    ax.text(0.02, 0.04, f"{p_txt} ({p_lr:.2e})", transform=ax.transAxes, fontsize=9)
    ax.grid(alpha=0.3)
    ax.set_axisbelow(True)

    # ③ 단계별 병목 소요 기간
    ax = axes[1, 0]
    tr = trans.copy()
    labels = tr["step"].tolist()
    y = np.arange(len(tr))
    colors = plt.cm.Blues(np.linspace(0.35, 0.85, len(tr)))
    ax.barh(y, tr["median"], xerr=[tr["median"] - tr["q1"], tr["q3"] - tr["median"]],
            capsize=3, color=colors, edgecolor="#333333", height=0.66)
    for yi, (_, r) in zip(y, tr.iterrows()):
        ax.text(r["q3"] + 2.0, yi, f"중앙값 {r['median']:.1f}개월 (IQR {r['q1']:.1f}–{r['q3']:.1f}, n={int(r['n'])})",
                va="center", fontsize=8.8)
    ax.set_yticks(y, labels)
    ax.invert_yaxis()
    ax.set_xlabel("소요 개월 (오차막대: IQR)")
    ax.set_xlim(0, max(tr["q3"].max() * 1.55, tr["median"].max() * 1.8))
    ax.set_title("③ 단계별 병목 소요 기간 — 전이별 중앙값 (역전 구역 제외, 양수 기간)", fontsize=12, fontweight="bold")
    ax.grid(axis="x", alpha=0.3)
    ax.set_axisbelow(True)
    ax.tick_params(axis="y", labelsize=9)

    # ④ 피처 중요도 (B구간 최종 모델, 그룹 순열 중요도)
    ax = axes[1, 1]
    imp = pd.DataFrame(kind_results["B"]["perm_importance"]).copy()
    imp["label_kr"] = imp["group"].map(group_labels("B"))
    imp = imp.sort_values("importance_cindex_drop_mean")
    y = np.arange(len(imp))
    vals = imp["importance_cindex_drop_mean"].clip(lower=0)
    colors = plt.cm.Oranges(np.linspace(0.35, 0.85, len(imp)))
    ax.barh(y, vals.values, xerr=imp["importance_std"].values, capsize=3, color=colors,
            edgecolor="#333333", height=0.66)
    for yi, (_, r) in zip(y, imp.iterrows()):
        ax.text(max(r["importance_cindex_drop_mean"], 0) + r["importance_std"] + 0.0015, yi,
                f"{r['importance_cindex_drop_mean']:.3f}", va="center", fontsize=9)
    ax.set_yticks(y, imp["label_kr"].tolist())
    ax.set_xlabel("순열 후 C-index 감소 (클수록 중요)")
    ax.set_title("④ 지연 위험 주요 요인 — B구간 최종 모델 그룹 순열 중요도", fontsize=12, fontweight="bold")
    ax.set_xlim(0, max(vals.max() + imp["importance_std"].max(), 0.02) * 1.25)
    ax.grid(axis="x", alpha=0.3)
    ax.set_axisbelow(True)

    # 리더보드 주석
    lines = ["CV C-index (5-fold) — 높을수록 좋음"]
    for k in ["A", "B"]:
        sr = kind_results[k]["survival"]
        lines.append(
            f"[{k}] Cox {sr['CoxPH']['c_index_mean']:.3f} | RSF {sr['RSF']['c_index_mean']:.3f} | GBSA {sr['GBSA']['c_index_mean']:.3f}"
        )
        lines.append(f"     유형 log-rank p={kind_results[k]['km']['type_logrank_p']:.2e} · 최종 {kind_results[k]['final_model']}")
    ax.text(0.98, 0.04, "\n".join(lines), transform=ax.transAxes, ha="right", va="bottom",
            fontsize=8.2, bbox=dict(boxstyle="round,pad=0.4", facecolor="#f7f7f7", edgecolor="#999999", alpha=0.92))

    fig.savefig(out_path, dpi=170, facecolor="white")
    plt.close(fig)


# ----------------------------------------------------------------------------
# 8. 메인
# ----------------------------------------------------------------------------
def main():
    ms, ev = load_data()
    print(f"[load] milestones={ms.shape}, events_valid_counted={len(ev)}")

    # ---------- EDA용 데이터 ----------
    kind_data = {}
    for kind in ["A", "B"]:
        scoring, train, X_all, meta = prepare_dataset(ms, ev, kind)
        kind_data[kind] = {"scoring": scoring, "train": train, "X_all": X_all, "meta": meta}

    trainA, trainB = kind_data["A"]["train"], kind_data["B"]["train"]
    print(f"[cohort] A train N={len(trainA)} (events={int(trainA.event.sum())}, censored={int((1-trainA.event).sum())})")
    print(f"[cohort] B train N={len(trainB)} (events={int(trainB.event.sum())}, censored={int((1-trainB.event).sum())})")

    typeA, typeB = summarize_type(trainA), summarize_type(trainB)
    districtA, districtB = summarize_district(trainA), summarize_district(trainB)
    trans = transition_summary(ms)
    ch_tbl, ch_total = change_stats(ev, ms)

    kmA_type = km_stats(trainA.assign(type_grp=trainA["project_type"]), "type_grp")
    kmB_df = trainB.copy()
    kmB_df["type_grp"] = kmB_df["project_type"].replace(
        {"소규모재개발": "소규모(재건축·재개발)", "소규모재건축": "소규모(재건축·재개발)"})
    kmB = km_stats(kmB_df, "type_grp")
    kmA_overall = km_stats(trainA)["overall"]
    kmB_overall = km_stats(trainB)["overall"]

    # ---------- 모델링 ----------
    kind_results = {}
    for kind in ["A", "B"]:
        data = kind_data[kind]
        scoring, train, X_all, meta = data["scoring"], data["train"], data["X_all"], data["meta"]
        X_train = X_all.loc[train.index]
        folds = make_survival_folds(train)
        surv = run_survival_cv(train, X_train, folds, compute_tauc=True)
        # 최종 모델: CV C-index 최고 모델 (CoxPH와 0.01 이내면 해석 용이한 CoxPH 우선)
        best_candidates = sorted(["CoxPH", "RSF", "GBSA"], key=lambda k: surv[k]["c_index_mean"], reverse=True)
        best = best_candidates[0]
        if best != "CoxPH" and (surv[best]["c_index_mean"] - surv["CoxPH"]["c_index_mean"]) <= 0.01:
            best = "CoxPH"
        print(f"[{kind}] survival CV:", {k: round(v["c_index_mean"], 3) for k, v in surv.items() if k in ("CoxPH", "RSF", "GBSA")},
              "-> final", best)

        comp = train[train["event"] == 1].copy()
        X_comp = X_train.loc[comp.index].reset_index(drop=True)
        clf = run_classification_cv(comp, X_comp)
        reg = run_regression_cv(comp, X_comp)

        # 최종 모델 전체 적합 → 전체 채점 대상(scoring, 비역전) 점수
        dur, evt = train["dur"].values.astype(float), train["event"].values.astype(bool)
        final_model = fit_model(best, X_train, dur, evt)
        risk_all = predict_risk_at_horizon(final_model, best, X_all) * 100.0
        ci_lo, ci_hi, n_ok = bootstrap_risk_ci(best, X_train, dur, evt, X_all, N_BOOT)
        ci_lo = ci_lo * 100.0
        ci_hi = ci_hi * 100.0
        print(f"[{kind}] bootstrap {n_ok}/{N_BOOT} fits, risk range {np.nanmin(risk_all):.1f}~{np.nanmax(risk_all):.1f}, median {np.nanmedian(risk_all):.1f}")

        # CoxPH는 해석·기여요인용으로 항상 별도 적합
        cox = fit_model("CoxPH", X_train, dur, evt)
        cox_sum = cox.summary.copy()
        cox_rows = []
        for idx, r in cox_sum.iterrows():
            coef_v = float(r["coef"])
            se_v = float(r["se(coef)"])
            cox_rows.append({
                "covariate": str(idx), "coef": coef_v, "hr": float(r["exp(coef)"]),
                "hr_low": float(np.exp(coef_v - 1.96 * se_v)),
                "hr_high": float(np.exp(coef_v + 1.96 * se_v)),
                "z": float(r["z"]), "p": float(r["p"]),
            })
        cox_rows.sort(key=lambda x: abs(x["z"]), reverse=True)

        top_factors, contrib = final_model_group_attribution(final_model, best, X_all, meta, kind)

        # 그룹 순열 중요도
        imp = permutation_importance(final_model, best, X_train, dur, evt, meta["groups"], N_PERM)
        for r in imp:
            r["label"] = group_labels(kind).get(r["group"], r["group"])

        # 위험 구간별 분포
        sc = scoring.copy()
        sc["risk_score"] = risk_all
        sc["risk_band"] = [assign_band(x) for x in risk_all]
        band_counts = sc["risk_band"].value_counts().to_dict()

        kind_results[kind] = {
            "n_train": int(len(train)), "n_events": int(train["event"].sum()),
            "n_censored": int((1 - train["event"]).sum()),
            "n_scoring": int(len(scoring)),
            "delay_pos_completed": int((comp["dur"] > HORIZON).sum()),
            "delay_neg_completed": int((comp["dur"] <= HORIZON).sum()),
            "survival": surv,
            "classification": clf,
            "regression": reg,
            "final_model": best,
            "cox_summary": cox_rows,
            "perm_importance": imp,
            "boot_n_ok": int(n_ok),
            "risk_band_counts": band_counts,
            "meta": {k: v for k, v in meta.items() if k not in ("groups",)},
            "feature_groups": meta["groups"],
        }
        # 저장용
        data["scoring_scored"] = sc
        data["X_train"] = X_train
        data["risk_all"] = risk_all
        data["ci_lo"] = ci_lo
        data["ci_hi"] = ci_hi
        data["top_factors_all"] = top_factors
        data["contrib"] = contrib
        data["cox"] = cox
        data["km"] = {"type_logrank_p": kmA_type["_logrank_p"] if kind == "A" else kmB["_logrank_p"]}
        kind_results[kind]["km"] = {"type_logrank_p": float(data["km"]["type_logrank_p"])}
        data["scored_table"] = pd.DataFrame({
            "area_id": sc["area_id"].values,
            "risk_score": risk_all,
            "ci_lo": ci_lo,
            "ci_hi": ci_hi,
            "top_factors": top_factors,
            "A_or_B": kind,
        })

    # ---------- 민감도 분석: 역전 구역 포함 / 미사용 제외 ----------
    print("[sensitivity] running ...")
    sensitivity = {}
    for kind in ["A", "B"]:
        settings = {
            "primary(역전제외)": dict(include_reversal=False, exclude_unused=False),
            "역전포함": dict(include_reversal=True, exclude_unused=False),
            "미사용제외": dict(include_reversal=False, exclude_unused=True),
        }
        sensitivity[kind] = {}
        for sname, kw in settings.items():
            scoring_s, train_s, X_s, meta_s = prepare_dataset(ms, ev, kind, **kw)
            Xtr = X_s.loc[train_s.index]
            folds_s = make_survival_folds(train_s)
            res_s = run_survival_cv(train_s, Xtr, folds_s, compute_tauc=False)
            sensitivity[kind][sname] = {
                "n_train": int(len(train_s)),
                "events": int(train_s["event"].sum()),
                "CoxPH": res_s["CoxPH"]["c_index_mean"],
                "RSF": res_s["RSF"]["c_index_mean"],
                "GBSA": res_s["GBSA"]["c_index_mean"],
                "type_only_cox": res_s["type_only_cox"]["c_index_mean"],
            }
        print(f"[sensitivity][{kind}]", {k: (v["n_train"], round(v["CoxPH"], 3), round(v["RSF"], 3), round(v["GBSA"], 3)) for k, v in sensitivity[kind].items()})

    # ---------- 구역별 예측표(wide, 433행) ----------
    pred_rows = []
    long_rows = []
    for _, r in ms.iterrows():
        aid = r["area_id"]
        base = {
            "district": r["district"], "area_id": aid, "area_name": r["area_name"],
            "project_type": r["project_type"], "current_stage": r["current_stage"],
            "usage_status": r["usage_status"],
        }
        # 각 구간 점수 lookup
        looked = {}
        for kind in ["A", "B"]:
            tab = kind_data[kind]["scored_table"].set_index("area_id")
            if aid in tab.index:
                looked[kind] = tab.loc[aid]
        A_score = float(looked["A"]["risk_score"]) if "A" in looked else np.nan
        B_score = float(looked["B"]["risk_score"]) if "B" in looked else np.nan

        # 장기표(구간별)
        for kind in ["A", "B"]:
            if kind not in looked:
                continue
            sc = kind_data[kind]["scoring_scored"].set_index("area_id").loc[aid]
            row = dict(base)
            row.update({
                "cohort": "A_구역지정→사업시행" if kind == "A" else "B_조합설립→사업시행",
                "start_date": sc["start_date"].date().isoformat() if pd.notna(sc["start_date"]) else "",
                "target_date": sc["project_implementation_date"].date().isoformat() if pd.notna(sc["project_implementation_date"]) else "",
                "observed_or_elapsed_months": round(float(sc["dur"]), 2) if pd.notna(sc["dur"]) else np.nan,
                "event_observed": int(sc["event"]),
                "is_right_censored": "Y" if sc["status"] == "censored" else ("N" if sc["status"] == "event" else "NA"),
                "in_modeling_cohort": "Y" if sc["status"] in ("event", "censored") and pd.notna(sc["dur"]) and sc["dur"] > 0 else "N",
                "excluded_reason": sc["excluded_reason"] if sc["excluded_reason"] else "",
                "risk_score_0_100": round(float(looked[kind]["risk_score"]), 2),
                "ci_low_0_100": round(float(looked[kind]["ci_lo"]), 2),
                "ci_high_0_100": round(float(looked[kind]["ci_hi"]), 2),
                "risk_band": assign_band(float(looked[kind]["risk_score"])),
                "top_factors": looked[kind]["top_factors"],
            })
            long_rows.append(row)

        # 대표(primary) 구간 선택: A(구역지정 있음) 우선, 없으면 B
        if r["is_reversal"]:
            primary = "제외(순서역전)"
            sc = None
        elif pd.notna(r["zone_designation_date"]):
            primary = "A_구역지정→사업시행"
            sc = kind_data["A"]["scoring"].set_index("area_id").loc[aid] if aid in kind_data["A"]["scoring"]["area_id"].values else None
        elif pd.notna(r["union_establishment_date"]):
            primary = "B_조합설립→사업시행"
            sc = kind_data["B"]["scoring"].set_index("area_id").loc[aid] if aid in kind_data["B"]["scoring"]["area_id"].values else None
        else:
            primary = "평가불가(기준단계 일자 없음)"
            sc = None

        row = dict(base)
        row["primary_cohort"] = primary
        if sc is not None:
            score = float(looked[primary[0]]["risk_score"]) if primary[0] in looked else np.nan
            ci_lo_v = float(looked[primary[0]]["ci_lo"]) if primary[0] in looked else np.nan
            ci_hi_v = float(looked[primary[0]]["ci_hi"]) if primary[0] in looked else np.nan
            top_f = looked[primary[0]]["top_factors"] if primary[0] in looked else ""
            # 실제 소요/경과 개월
            if sc["status"] == "event":
                obs = float(sc["dur"])
            elif sc["status"] == "censored":
                obs = float(sc["dur"])
            elif sc["status"] == "terminated":
                diss = r["dissolution_or_cancel_date"]
                if pd.notna(diss) and diss >= sc["start_date"]:
                    obs = (diss - sc["start_date"]).days / 30.44
                else:
                    obs = (CUTOFF - sc["start_date"]).days / 30.44 if pd.notna(sc["start_date"]) else np.nan
            else:
                obs = np.nan
            in_model = "Y" if sc["status"] in ("event", "censored") and pd.notna(sc["dur"]) and sc["dur"] > 0 else "N"
            rec, reason = recommend(score, r["project_type"], status=sc["status"],
                                    elapsed=obs if sc["status"] == "censored" else None, in_model=in_model)
            if sc["status"] == "event":
                reason = "[이미 사업시행인가 도달 — 기준시점 사전진단 참고] " + reason
            progress = {"event": "완료(사업시행인가 도달)", "censored": "진행 중(중도절단)",
                        "terminated": "해제·중단(사업시행 전)", "inconsistent": "일자 누락"}.get(sc["status"], "")
            row.update({
                "progress_status": progress,
                "start_date": sc["start_date"].date().isoformat() if pd.notna(sc["start_date"]) else "",
                "target_date": sc["project_implementation_date"].date().isoformat() if pd.notna(sc["project_implementation_date"]) else "",
                "observed_or_elapsed_months": round(obs, 2) if pd.notna(obs) else np.nan,
                "event_observed": int(sc["event"]) if sc["status"] in ("event", "censored") else 0,
                "is_right_censored": "Y" if sc["status"] == "censored" else ("N" if sc["status"] == "event" else "NA"),
                "in_modeling_cohort": in_model,
                "excluded_reason": sc["excluded_reason"] if sc["excluded_reason"] else "",
                "risk_score_0_100": round(score, 2) if pd.notna(score) else np.nan,
                "ci_low_0_100": round(ci_lo_v, 2) if pd.notna(ci_lo_v) else np.nan,
                "ci_high_0_100": round(ci_hi_v, 2) if pd.notna(ci_hi_v) else np.nan,
                "risk_band": assign_band(score),
                "top_factors": top_f,
                "recommended_type": rec,
                "recommendation_reason": reason,
            })
        else:
            if r["is_reversal"]:
                rec, reason = "진단 보류", "단계 순서 역전 이상치(18개 구역)로 1차 모델에서 제외"
                exc = "순서 역전 이상치"
            else:
                if r["current_stage"] in TERM_STAGES:
                    rec, reason = "공공참여 검토", "사업시행계획인가 전 해제·조합해산 → 재추진 시 공공지원 검토"
                else:
                    rec, reason = "진단 보류", "구역지정·조합설립 일자 없음(추진위 이전·예정구역 단계 등)"
                exc = "기준단계 일자 없음"
            row.update({
                "start_date": "", "target_date": "", "observed_or_elapsed_months": np.nan,
                "event_observed": np.nan, "is_right_censored": "NA", "in_modeling_cohort": "N",
                "excluded_reason": exc, "risk_score_0_100": np.nan,
                "ci_low_0_100": np.nan, "ci_high_0_100": np.nan, "risk_band": "",
                "top_factors": "", "recommended_type": rec, "recommendation_reason": reason,
                "progress_status": ("제외(순서역전)" if r["is_reversal"] else
                                    ("해제·중단" if r["current_stage"] in TERM_STAGES else "기준단계 미도래")),
            })
        row["A_risk_score_0_100"] = round(A_score, 2) if pd.notna(A_score) else np.nan
        row["B_risk_score_0_100"] = round(B_score, 2) if pd.notna(B_score) else np.nan
        row["delay_threshold_months"] = HORIZON
        pred_rows.append(row)

    pred_cols = [
        "district", "area_id", "area_name", "project_type", "current_stage", "usage_status",
        "primary_cohort", "start_date", "target_date", "observed_or_elapsed_months",
        "event_observed", "is_right_censored", "in_modeling_cohort", "excluded_reason", "progress_status",
        "delay_threshold_months", "risk_score_0_100", "ci_low_0_100", "ci_high_0_100", "risk_band",
        "top_factors", "recommended_type", "recommendation_reason",
        "A_risk_score_0_100", "B_risk_score_0_100",
    ]
    pred = pd.DataFrame(pred_rows)[pred_cols]
    pred_path = DOWNLOADS / "busan_redevelopment_predictions.csv"
    pred.to_csv(pred_path, index=False, encoding="utf-8-sig")
    long_path = DOWNLOADS / "busan_redevelopment_predictions_long.csv"
    pd.DataFrame(long_rows).to_csv(long_path, index=False, encoding="utf-8-sig")
    print(f"[save] {pred_path} rows={len(pred)}; {long_path} rows={len(long_rows)}")

    # 요약 통계 (리포트용)
    rec_counts = pred["recommended_type"].value_counts().to_dict()
    band_counts_all = pred["risk_band"].replace("", np.nan).dropna().value_counts().to_dict()
    scored_pred = pred[pred["risk_score_0_100"].notna()].copy()
    top_cols = ["district", "area_name", "project_type", "current_stage", "primary_cohort",
                "start_date", "observed_or_elapsed_months", "risk_score_0_100", "ci_low_0_100", "ci_high_0_100",
                "risk_band", "top_factors", "recommended_type"]
    top10 = scored_pred.sort_values("risk_score_0_100", ascending=False).head(10)[top_cols].to_dict(orient="records")
    top10_ongoing = scored_pred[scored_pred["is_right_censored"] == "Y"].sort_values(
        "risk_score_0_100", ascending=False).head(15)[top_cols].to_dict(orient="records")
    # 구간별 점수 분포
    risk_dist = {}
    for kind in ["A", "B"]:
        s = kind_data[kind]["scored_table"]["risk_score"]
        risk_dist[kind] = {
            "n": int(len(s)), "min": float(s.min()), "q25": float(s.quantile(0.25)),
            "median": float(s.median()), "q75": float(s.quantile(0.75)), "max": float(s.max()),
            "mean": float(s.mean()),
            "bands": kind_results[kind]["risk_band_counts"],
        }
    # 민감도/역전 요약
    funnel = {}
    for kind, start_col in [("A", "zone_designation_date"), ("B", "union_establishment_date")]:
        rows = build_cohort_rows(ms, start_col)
        reasons = rows[rows["exclude_primary"]]["excluded_reason"].value_counts().to_dict()
        funnel[kind] = {
            "has_start": int(len(rows)), "reversal": int(rows["is_reversal"].sum()),
            "excluded_primary_details": {str(k): int(v) for k, v in reasons.items()},
            "train_n": int(len(kind_data[kind]["train"])),
            "events": int(kind_data[kind]["train"]["event"].sum()),
            "censored": int((1 - kind_data[kind]["train"]["event"]).sum()),
            "unused_in_train": int(kind_data[kind]["train"]["is_unused"].sum()),
            "scoring_n": int(len(kind_data[kind]["scoring"])),
        }
    # negative durations overall check (A/B intervals among reversal included)
    allA = build_cohort_rows(ms, "zone_designation_date")
    allB = build_cohort_rows(ms, "union_establishment_date")
    neg = {"A_negative": int((allA["dur"] < 0).sum()), "B_negative": int((allB["dur"] < 0).sum()),
           "reversal_zones": int(ms["is_reversal"].sum())}

    # ---------- 차트 ----------
    kmB_for_chart = {"df": kmB_df, "logrank_p": kmB["_logrank_p"]}
    chart_path = DOWNLOADS / "busan_redevelopment_charts.png"
    make_charts(ms, ev, typeA, typeB, districtA, trans, kind_results, kmB_for_chart, chart_path)
    print(f"[save] {chart_path}")

    # ---------- metrics json ----------
    def clean(o):
        if isinstance(o, dict):
            return {str(k): clean(v) for k, v in o.items()}
        if isinstance(o, (list, tuple)):
            return [clean(v) for v in o]
        if isinstance(o, (np.floating,)):
            return None if not np.isfinite(o) else float(o)
        if isinstance(o, (np.integer,)):
            return int(o)
        if isinstance(o, float):
            return None if not np.isfinite(o) else o
        if isinstance(o, (pd.Timestamp,)):
            return o.isoformat()
        return o

    metrics = {
        "config": {"seed": SEED, "cutoff": CUTOFF.date().isoformat(), "horizon_months": HORIZON,
                   "n_splits": N_SPLITS, "n_boot": N_BOOT, "cox_penalty": COX_PENALTY,
                   "has_xgboost": bool(HAS_XGB)},
        "funnel": funnel,
        "negative_duration_check": neg,
        "type_stats_A": typeA.to_dict(orient="records"),
        "type_stats_B": typeB.to_dict(orient="records"),
        "district_stats_A": districtA.to_dict(orient="records"),
        "district_stats_B": districtB.to_dict(orient="records"),
        "transition_stats": trans.to_dict(orient="records"),
        "change_stats_by_milestone": ch_tbl.to_dict(orient="records"),
        "change_stats_total": ch_total,
        "km_overall_A": kmA_overall, "km_overall_B": kmB_overall,
        "km_by_type_A": kmA_type, "km_by_type_B": kmB,
        "results": kind_results,
        "sensitivity": sensitivity,
        "risk_distribution": risk_dist,
        "recommendation_counts": rec_counts,
        "risk_band_counts_primary": band_counts_all,
        "top10_risk_zones": top10,
        "top10_ongoing_risk_zones": top10_ongoing,
        "files": {
            "predictions": str(pred_path.relative_to(ROOT)),
            "predictions_long": str(long_path.relative_to(ROOT)),
            "charts": str(chart_path.relative_to(ROOT)),
        },
    }
    metrics_path = DOWNLOADS / "busan_redevelopment_metrics.json"
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(clean(metrics), f, ensure_ascii=False, indent=2)
    print(f"[save] {metrics_path}")

    # ---------- 콘솔 요약 ----------
    print("\n===== SUMMARY =====")
    print("A train N=%d (event %d, cens %d); B train N=%d (event %d, cens %d)" % (
        kind_results["A"]["n_train"], kind_results["A"]["n_events"], kind_results["A"]["n_censored"],
        kind_results["B"]["n_train"], kind_results["B"]["n_events"], kind_results["B"]["n_censored"]))
    for kind in ["A", "B"]:
        r = kind_results[kind]
        print(f"\n[{kind}] final={r['final_model']}  CV C-index: " +
              ", ".join(f"{k}={v['c_index_mean']:.3f}±{v['c_index_std']:.3f}" for k, v in r["survival"].items() if k != "type_only_cox") +
              f" | type_only={r['survival']['type_only_cox']['c_index_mean']:.3f}")
        print("    tAUC48: " + ", ".join(f"{k}={v['tauc48_mean']:.3f}" for k, v in r["survival"].items() if k != "type_only_cox" and v.get("tauc48_mean") is not None))
        print("    classification AUC: " + ", ".join(f"{k}={v['roc_auc_mean']:.3f}" for k, v in r["classification"].items() if not k.startswith("_") and "roc_auc_mean" in v))
        print("    regression MAE: " + ", ".join(f"{k}={v['mae_mean']:.1f}" for k, v in r["regression"]["models"].items()) +
              f" | median baseline={r['regression']['baseline_median_mae']:.1f}")
        print("    band counts:", r["risk_band_counts"])
        print("    top importance:", [(x["label"], round(x["importance_cindex_drop_mean"], 3)) for x in r["perm_importance"][:5]])
    print("\nrecommendation counts:", rec_counts)
    print("risk band counts (primary):", band_counts_all)
    print("top10 risk (all):", [(x["area_name"], x["risk_score_0_100"]) for x in top10])
    print("top10 risk (ongoing censored):", [(x["area_name"], x["risk_score_0_100"]) for x in top10_ongoing[:10]])
    print("sensitivity:", json.dumps(clean(sensitivity), ensure_ascii=False))


if __name__ == "__main__":
    main()
