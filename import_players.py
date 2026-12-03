import nflreadpy as nfl

def main():
    print("Fetching 2026 NFL rosters using nflreadpy...")
    
    # 1. Load the roster data for the 2026 season
    # Note: nflreadpy returns a Polars DataFrame by default
    rosters_df = nfl.load_rosters([2026])
    
    # 2. Export the data to a CSV file
    # We convert it back to pandas first for standard CSV exporting
    filename = "player_bios.csv"
    rosters_df.to_pandas().to_csv(filename, index=False)
    
    print(f"Success! 2026 roster records have been saved to '{filename}'.")

if __name__ == "__main__":
    main()