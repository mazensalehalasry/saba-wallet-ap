#!/bin/sh
# Copy Prototype-v3 into www (backups left out). Run from this folder after every v3 change, then push.
SRC="../../../Prototype-v3"
rm -rf www && mkdir www && (cd "$SRC" && tar cf - --exclude='*.pre-*' --exclude='icons.pre-*' .) | (cd www && tar xf -)
