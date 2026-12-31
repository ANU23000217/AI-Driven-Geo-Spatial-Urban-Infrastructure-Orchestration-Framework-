"""Temporal complaint trend analysis: daily/weekly counts, category trends,
and simple linear trend-direction estimation (increasing/decreasing/stable)
using numpy polyfit - no heavy time-series library required.
"""
import numpy as np
import pandas as pd


def daily_trend(complaints_df: pd.DataFrame) -> pd.DataFrame:
    if complaints_df.empty:
        return pd.DataFrame(columns=["date", "count"])
    df = complaints_df.copy()
    df["date"] = pd.to_datetime(df["created_at"]).dt.date
    trend = df.groupby("date").size().reset_index(name="count")
    return trend.sort_values("date")


def category_trend(complaints_df: pd.DataFrame) -> pd.DataFrame:
    if complaints_df.empty:
        return pd.DataFrame(columns=["category", "count", "direction", "slope"])
    df = complaints_df.copy()
    df["date_ordinal"] = pd.to_datetime(df["created_at"]).map(lambda d: d.toordinal())

    rows = []
    for cat, group in df.groupby("category"):
        count = len(group)
        if len(group) >= 2:
            x = group["date_ordinal"].to_numpy()
            y = np.arange(len(group))  # cumulative index as proxy for volume trend
            slope = float(np.polyfit(x, y, 1)[0])
        else:
            slope = 0.0

        if slope > 0.02:
            direction = "increasing"
        elif slope < -0.02:
            direction = "decreasing"
        else:
            direction = "stable"

        rows.append({"category": cat, "count": count, "direction": direction, "slope": round(slope, 4)})

    return pd.DataFrame(rows).sort_values("count", ascending=False)


def ward_trend(complaints_df: pd.DataFrame) -> pd.DataFrame:
    if complaints_df.empty or "ward_number" not in complaints_df.columns:
        return pd.DataFrame(columns=["ward_number", "count", "avg_priority"])
    df = complaints_df.copy()
    agg = df.groupby("ward_number").agg(
        count=("id", "count"),
        avg_priority=("priority_score", "mean") if "priority_score" in df.columns else ("id", "count"),
    ).reset_index()
    return agg.sort_values("count", ascending=False)
