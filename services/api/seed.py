"""Compatibility entry point; prefer `uv run seed` in services/api."""
from api.suppliers.seed import main

if __name__ == "__main__":
    main()
