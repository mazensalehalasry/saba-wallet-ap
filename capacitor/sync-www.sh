#!/bin/sh
# Copy Prototype-v5.5 into www (backups and notes left out). Run from this folder after every 5.5 change, then push.
SRC="../../../Prototype-v5.5"
rm -rf www && mkdir www && (cd "$SRC" && tar cf - --exclude='*.pre-*' --exclude=NATIVE.md --exclude='icons.pre-*' .) | (cd www && tar xf -)
