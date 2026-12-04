import os
import nflreadpy as nfl
import pandas as pd

# Pull only the current season for weekly updates.
# For a one-time historical backfill, use: seasons_to_pull = list(range(2000, 2027))
seasons = list(range(2000, 2026))
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data_files")
FILENAME = os.path.join(DATA_DIR, "team_weekly_stats.csv")

def main():
    print(f"Fetching weekly NFL team stats for {seasons} using nflreadpy...")

    # summary_level='week' returns game-by-game team stats
    df = nfl.load_team_stats(seasons=seasons, summary_level="week").to_pandas()

    # If the CSV already exists, replace only the seasons we just fetched
    if os.path.exists(FILENAME):
        existing = pd.read_csv(FILENAME)
        if "season" in existing.columns:
            existing = existing[~existing["season"].isin(seasons)]
            df = pd.concat([existing, df], ignore_index=True)

    df.to_csv(FILENAME, index=False)
    print(f"Successfully saved {len(df)} weekly team rows to '{FILENAME}'.")

if __name__ == "__main__":
    main()
