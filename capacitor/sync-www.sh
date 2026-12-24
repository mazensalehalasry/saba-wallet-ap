#!/bin/sh
# Copy Prototype-v5.6 into www (backups, notes and 5 MB of pictures no page uses are left out). Run from this folder after every 5.6 change, then push.
SRC="../../../Prototype-v5.6"
rm -rf www && mkdir www && (cd "$SRC" && tar cf - --exclude='*.pre-*' --exclude=NATIVE.md --exclude='icons.pre-*' --exclude='onboarding/*.png' --exclude=banner-saba-wallet.png .) | (cd www && tar xf -)
