import os
import nflreadpy as nfl
import pandas as pd

# Pull only the current season for weekly updates.
# For a one-time historical backfill, use: seasons = list(range(2005, 2027))
season = 2026
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data_files")
FILENAME = os.path.join(DATA_DIR, "player_weekly_stats.csv")

def main():
    print(f"Fetching weekly NFL player stats for {season} using nflreadpy...")

    stats_df = nfl.load_player_stats(season, summary_level="week").to_pandas()

    # If the CSV already exists, replace only the seasons we just fetched
    if os.path.exists(FILENAME):
        existing = pd.read_csv(FILENAME)
        if "season" in existing.columns:
            existing = existing[~existing["season"].isin([season] if isinstance(season, int) else season)]
            stats_df = pd.concat([existing, stats_df], ignore_index=True)

    stats_df.to_csv(FILENAME, index=False)
    print(f"Success! Saved {len(stats_df)} weekly player rows to '{FILENAME}'.")

if __name__ == "__main__":
    main()
