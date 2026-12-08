#!/usr/bin/env bash
# Dawna nazwa – to samo co pakiet.sh (mapa miasta albo pakiet katalogu do Księgi).
exec bash "$(dirname "$0")/pakiet.sh" "$@"
