"""Collects the test scores of all 96 PPO runs into one small file for the case study.

    git clone https://github.com/MoheebAbusamra/PPO-ReinforcementLearning-MuJoCo
    python3 tools/evidence/ppo.py PPO-ReinforcementLearning-MuJoCo src/data/ppo-runs.json

Every run is tested on a separate environment while it trains (ten episodes each
time). The file keeps those scores for the three seeds, and the largest
probability ratio each setting reached.
"""
import json
import statistics
import sys
from pathlib import Path

ROBOTS = ["Hopper", "Walker2d", "HalfCheetah", "InvertedPendulum"]
SETTINGS = ["baseline", "clip_0.1", "clip_0.3", "epochs_5", "epochs_20", "no_norm", "iter_1024", "iter_4096"]
SEEDS = [0, 1, 2]


def main(repo: Path, out: Path) -> None:
    robots = {}
    ratio = {}
    for robot in ROBOTS:
        robots[robot] = {}
        for setting in SETTINGS:
            seeds = []
            final = []
            for seed in SEEDS:
                run = repo / "runs" / f"{robot}-v5" / "PPO" / setting / f"seed{seed}"
                summary = json.loads((run / "summary.json").read_text())
                diagnostics = json.loads((run / "ppo_diagnostics.json").read_text())
                seeds.append([round(score) for _, score, _ in summary["evals"]])
                final.append(summary["final_score"])
                ratio[setting] = max(ratio.get(setting, 0), diagnostics["max_ratio"])
            steps = [step for step, _, _ in summary["evals"]]
            robots[robot][setting] = {
                "steps": steps,
                "seeds": seeds,
                "final": [round(score) for score in final],
                "mean": round(statistics.mean(final)),
                "spread": round(statistics.pstdev(final)),
            }
    data = {"robots": robots, "ratio": {k: round(v, 1) for k, v in ratio.items()}}
    out.write_text(json.dumps(data, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
