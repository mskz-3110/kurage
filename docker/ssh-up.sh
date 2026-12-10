#!/usr/bin/env bash
set -euo pipefail

service=ssh
repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ssh_dir="${HOME}/.ssh"
identity_file="${ssh_dir}/kurage-ssh-ed25519"
public_key_file="${identity_file}.pub"
agent_socket="${ssh_dir}/kurage-ssh-agent.sock"
cd "$repo_root"

mkdir -p "$ssh_dir"
chmod 0700 "$ssh_dir"
if [[ ! -f "$identity_file" && ! -f "$public_key_file" ]]; then
  ssh-keygen -t ed25519 -f "$identity_file" -C "kurage-ssh"
elif [[ ! -f "$identity_file" || ! -f "$public_key_file" ]]; then
  printf 'SSH key pair is incomplete; refusing to overwrite existing key files.\n' >&2
  exit 1
fi

export SSH_AUTHORIZED_KEY
SSH_AUTHORIZED_KEY=$(<"$public_key_file")
if [[ -z "$SSH_AUTHORIZED_KEY" ]]; then
  printf 'SSH public key file is empty: %s\n' "$public_key_file" >&2
  exit 1
fi

agent_ready=false
if [[ -S "$agent_socket" ]]; then
  set +e
  SSH_AUTH_SOCK="$agent_socket" ssh-add -l >/dev/null 2>&1
  agent_status=$?
  set -e
  if [[ "$agent_status" -le 1 ]]; then
    agent_ready=true
  else
    rm -f "$agent_socket"
  fi
fi

if [[ "$agent_ready" != true ]]; then
  ssh-agent -a "$agent_socket" >/dev/null
fi

key_fingerprint=$(ssh-keygen -lf "$public_key_file" | awk '{print $2}')
if ! SSH_AUTH_SOCK="$agent_socket" ssh-add -l 2>/dev/null \
  | awk '{print $2}' \
  | grep -Fqx "$key_fingerprint"; then
  SSH_AUTH_SOCK="$agent_socket" ssh-add "$identity_file"
fi

docker compose build "$service"
docker compose up -d --force-recreate "$service"

port=$(docker compose port "$service" 2222 | sed 's/.*://')
known_hosts_file="${ssh_dir}/known_hosts"
if [[ -f "$known_hosts_file" ]]; then
  ssh-keygen -R "[127.0.0.1]:${port}" -f "$known_hosts_file" >/dev/null
fi

umask 077
cat > .ssh-connection.json <<EOF
{
  "host": "127.0.0.1",
  "port": $port,
  "username": "ssh-user",
  "identityFile": "$identity_file"
}
EOF
chmod 0600 .ssh-connection.json

printf 'SSH connection details written to %s/.ssh-connection.json\n' "$repo_root"
unset SSH_AUTHORIZED_KEY
