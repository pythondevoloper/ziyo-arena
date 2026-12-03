#!/usr/bin/env python
import os
import sys


def main():
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "olympiad_portal.settings")
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Django topilmadi. Virtual muhitni faollashtiring va `pip install -r requirements.txt` bajaring."
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
