import os
import nflreadpy as nfl
import pandas as pd

# Pull only the current season for weekly updates.
# For a one-time historical backfill, use: seasons_to_pull = list(range(2000, 2027))
season = 2026
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data_files")
FILENAME = os.path.join(DATA_DIR, "team_weekly_stats.csv")

def main():
    print(f"Fetching weekly NFL team stats for {season} using nflreadpy...")

    # summary_level='week' returns game-by-game team stats
    df = nfl.load_team_stats(seasons=season, summary_level="week").to_pandas()

    # If the CSV already exists, replace only the seasons we just fetched
    if os.path.exists(FILENAME):
        existing = pd.read_csv(FILENAME)
        if "season" in existing.columns:
            existing = existing[~existing["season"].isin([season] if isinstance(season, int) else season)]
            df = pd.concat([existing, df], ignore_index=True)

    df.to_csv(FILENAME, index=False)
    print(f"Successfully saved {len(df)} weekly team rows to '{FILENAME}'.")

if __name__ == "__main__":
    main()
