"""Synthetic confidence dataflow; no model or provider integration."""
import pandas as pd
from hamilton.function_modifiers import check_output, config


@check_output(range=(0.0, 1.0))  # Default importance is warn.
@config.when(mode="warn")
def confidence_series__warn(raw_values: list[float]) -> pd.Series:
    return pd.Series(raw_values)


@check_output(range=(0.0, 1.0), importance="fail")
@config.when(mode="fail")
def confidence_series__fail(raw_values: list[float]) -> pd.Series:
    return pd.Series(raw_values)


def mean_confidence(confidence_series: pd.Series) -> float:
    return float(confidence_series.mean())


def unrelated_summary() -> str:
    return "unrelated branch only"
