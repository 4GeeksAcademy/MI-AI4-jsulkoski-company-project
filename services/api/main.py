"""Compatibility entry point for the original incident and supplier launch commands."""
from api.main import app  # noqa: F401

if __name__ == "__main__":
    from api import main
    main()
