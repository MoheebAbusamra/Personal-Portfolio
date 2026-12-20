"""Retrains the delivery time model and writes its answers for the case study.

    git clone https://github.com/MoheebAbusamra/MachineLearning-RegressionProject-DeliveryTimePrediction
    pip install pandas scikit-learn
    python3 tools/evidence/delivery.py MachineLearning-RegressionProject-DeliveryTimePrediction src/data/delivery-model.json

The steps, the split and the settings are the ones in the project's notebook, so
the test error has to come out as 3.86 minutes. The script stops if it does not.

A browser can't run the model, so the file holds its answer for every mix of
distance, traffic, weather and other orders. Each answer is the average over the
same 600 test orders, with only those four things changed and no festival.
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder, StandardScaler

SEED = 42
TRAFFIC = ["Low", "Medium", "High", "Jam"]
WEATHER = ["Sunny", "Windy", "Stormy", "Sandstorms", "Cloudy", "Fog"]
ORDERS = [0, 1, 2, 3]
KM = list(range(2, 21))

NUMERIC = ["age", "rating", "vehicle_condition", "orders", "km", "hour"]
NAMES = ["weather", "city", "vehicle", "order", "festival", "day", "period", "city_name"]


def load(repo: Path) -> pd.DataFrame:
    df = pd.read_csv(repo / "data" / "train.csv")
    for col in df.select_dtypes(exclude=np.number).columns:
        df[col] = df[col].str.strip()
    df["Weatherconditions"] = df["Weatherconditions"].str.replace("conditions ", "", regex=False)
    df["Time_taken(min)"] = df["Time_taken(min)"].str.replace("(min) ", "", regex=False)
    df = df.replace("NaN", np.nan)

    lat1, lon1 = (np.radians(df[f"Restaurant_{c}"].abs()) for c in ("latitude", "longitude"))
    lat2, lon2 = (np.radians(df[f"Delivery_location_{c}"]) for c in ("latitude", "longitude"))
    a = np.sin((lat2 - lat1) / 2) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin((lon2 - lon1) / 2) ** 2
    ordered = pd.to_datetime(df["Time_Orderd"], format="%H:%M:%S")
    picked = pd.to_datetime(df["Time_Order_picked"], format="%H:%M:%S")

    out = pd.DataFrame(
        {
            "age": pd.to_numeric(df["Delivery_person_Age"]),
            "rating": pd.to_numeric(df["Delivery_person_Ratings"]),
            "vehicle_condition": df["Vehicle_condition"],
            "orders": pd.to_numeric(df["multiple_deliveries"]),
            "km": 6371 * 2 * np.arcsin(np.sqrt(a)),
            "hour": ordered.dt.hour.fillna(picked.dt.hour),
            "traffic": df["Road_traffic_density"],
            "weather": df["Weatherconditions"],
            "city": df["City"],
            "vehicle": df["Type_of_vehicle"],
            "order": df["Type_of_order"],
            "festival": df["Festival"],
            "day": pd.to_datetime(df["Order_Date"], format="%d-%m-%Y").dt.day_name(),
            "city_name": df["Delivery_person_ID"].str.split("RES").str[0],
            "minutes": pd.to_numeric(df["Time_taken(min)"]),
        }
    )
    out["period"] = pd.cut(
        out["hour"], [-1, 7, 10, 14, 16, 21, 23], labels=["Night", "Morning", "Lunch", "Afternoon", "Dinner", "Late"]
    ).astype(str)
    out["period"] = out["period"].replace("Late", "Night")
    made_up = (out["rating"] > 5) | (out["age"] == 15)
    out.loc[made_up, ["age", "rating"]] = np.nan
    return out


def pipeline(model) -> Pipeline:
    numeric = Pipeline([("fill", SimpleImputer(strategy="median")), ("scale", StandardScaler())])
    ordinal = Pipeline(
        [
            ("fill", SimpleImputer(strategy="most_frequent")),
            ("encode", OrdinalEncoder(categories=[TRAFFIC])),
            ("scale", StandardScaler()),
        ]
    )
    names = Pipeline(
        [
            ("fill", SimpleImputer(strategy="constant", fill_value="Missing")),
            ("encode", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    prepare = ColumnTransformer(
        [("num", numeric, NUMERIC), ("ord", ordinal, ["traffic"]), ("cat", names, NAMES)]
    )
    return Pipeline([("prepare", prepare), ("model", model)])


def main(repo: Path, out: Path) -> None:
    df = load(repo)
    x = df.drop(columns="minutes")
    y = df["minutes"]
    bins = pd.qcut(y, q=10, duplicates="drop")
    x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=0.2, random_state=SEED, stratify=bins)

    boosting = pipeline(
        GradientBoostingRegressor(
            n_estimators=150, learning_rate=0.05, max_depth=8, subsample=0.8, random_state=SEED
        )
    ).fit(x_train, y_train)
    line = pipeline(Ridge(alpha=1)).fit(x_train, y_train)

    def rmse(model) -> float:
        return float(np.sqrt(((y_test - model.predict(x_test)) ** 2).mean()))

    errors = round(rmse(boosting), 2), round(rmse(line), 2)
    print("test error in minutes:", errors)
    if errors != (3.86, 6.05):
        sys.exit("These are not the project's models.")

    sample = x_test.sample(600, random_state=SEED).assign(festival="No")
    minutes, straight, seen = [], [], []
    for orders in ORDERS:
        for weather in WEATHER:
            for traffic in TRAFFIC:
                mixes = pd.concat(
                    sample.assign(orders=orders, weather=weather, traffic=traffic, km=float(km)) for km in KM
                )
                for model, rows in ((boosting, minutes), (line, straight)):
                    means = model.predict(mixes).reshape(len(KM), -1).mean(axis=1)
                    rows.append([round(float(m), 1) for m in means])
                alike = df[(df["orders"] == orders) & (df["weather"] == weather) & (df["traffic"] == traffic)]
                seen.append([int((alike["km"] - km).abs().le(1).sum()) for km in KM])

    # a straight line only needs its two ends
    ends = [[row[0], row[-1]] for row in straight]
    data = {"km": KM, "traffic": TRAFFIC, "weather": WEATHER, "orders": ORDERS}
    data |= {"minutes": minutes, "line": ends, "seen": seen}
    out.write_text(json.dumps(data, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
