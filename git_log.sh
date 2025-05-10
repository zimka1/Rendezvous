#!/bin/bash

git log --pretty=format:'%h %an %s' --shortstat |
awk '
/^[0-9a-f]/ { commit=$0 }
/files changed/ {
    insertions = 0
    if ($0 ~ /insertions/) {
        for (i = 1; i <= NF; i++) {
            if ($(i+1) == "insertion," || $(i+1) == "insertions,") {
                insertions = $(i)
                break
            }
        }
    }
    print insertions, commit
}
' | sort -nr | head -10

