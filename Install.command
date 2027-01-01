#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname "$0")" && pwd -P)
target="$root/memento"
bin="$HOME/.local/bin"
link="$bin/memento"
if [ ! -x "$target" ]; then
  echo "Missing executable at $target. Run node build.mjs in the project first." >&2
  exit 1
fi
mkdir -p "$bin"
if [ -L "$link" ] && [ "$(readlink "$link")" = "$target" ]; then
  echo "Already linked to $target"
elif [ -e "$link" ] || [ -L "$link" ]; then
  echo "An existing command occupies $link. Nothing changed." >&2
  exit 1
else
  ln -s "$target" "$link"
  echo "Installed $link"
fi
case ":$PATH:" in
  *":$bin:"*) echo "Run memento from any directory." ;;
  *) echo "Add $bin to your PATH to run memento." ;;
esac
exec "$link"
