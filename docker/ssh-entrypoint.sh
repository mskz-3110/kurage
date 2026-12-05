#!/bin/sh
set -eu

username=ssh-user
password=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
mkdir -p /run/sshd
chmod 0755 /run/sshd
ssh-keygen -A
useradd --create-home --shell /bin/bash "$username"
printf '%s:%s\n' "$username" "$password" | chpasswd
printf '%s\n' "$password" > /run/ssh-user-password
chmod 0600 /run/ssh-user-password
unset password

exec /usr/sbin/sshd -D
