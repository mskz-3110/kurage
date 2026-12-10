#!/bin/sh
set -eu

mkdir -p /run/sshd
chmod 0755 /run/sshd
ssh-keygen -A

exec /usr/sbin/sshd -D -e
