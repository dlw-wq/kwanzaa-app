#!/bin/bash
# Publishes the web app (www/) to the gh-pages branch, which GitHub Pages serves at
# https://dlw-wq.github.io/kwanzaa-app/ . If an Android build exists, it is also published
# as download/kwanzaa.apk so testers can install it from a link.
set -e
cd "$(dirname "$0")/.."
apk=android/app/build/outputs/apk/debug/app-debug.apk
tmp=$(mktemp -d)
git fetch -q origin gh-pages
git worktree add -q -B gh-pages "$tmp" origin/gh-pages
find "$tmp" -mindepth 1 -maxdepth 1 ! -name .git ! -name download -exec rm -rf {} +
cp -r www/. "$tmp"/
if [ -f "$apk" ]; then mkdir -p "$tmp/download" && cp "$apk" "$tmp/download/kwanzaa.apk"; fi
git -C "$tmp" add -A
git -C "$tmp" commit -q -m "Publish site" || echo "nothing new to publish"
git -C "$tmp" push -q origin gh-pages
git worktree remove --force "$tmp"
