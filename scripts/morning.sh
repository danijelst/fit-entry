#!/usr/bin/env bash
# Prints a time zone in which it is now between 8 and 9 in the morning, because a test that runs across midnight sees two days.
ahead=$(((8 - 10#$(date -u +%H) + 11 + 24) % 24 - 11))
# In these names, the sign is the other way round.
if [ "$ahead" -ge 0 ]; then echo "Etc/GMT-$ahead"; else echo "Etc/GMT+$((-ahead))"; fi
