#!/bin/bash
# Keep the original packaging command available.
exec bash "$(dirname "$0")/scripts/package-desktop.sh" "$@"
