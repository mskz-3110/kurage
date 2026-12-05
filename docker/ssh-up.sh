#!/usr/bin/env bash
set -euo pipefail

service=ssh
repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$repo_root"

docker compose build "$service"
docker compose up -d --force-recreate "$service"

password=$(docker compose exec -T "$service" cat /run/ssh-user-password)
docker compose exec -T "$service" rm -f /run/ssh-user-password
port=$(docker compose port "$service" 2222 | sed 's/.*://')

umask 077
cat > .ssh-connection.json <<EOF
{
  "host": "127.0.0.1",
  "port": $port,
  "username": "ssh-user",
  "password": "$password"
}
EOF
chmod 0600 .ssh-connection.json

printf 'SSH connection details written to %s/.ssh-connection.json\n' "$repo_root"
unset password
