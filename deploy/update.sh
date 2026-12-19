#!/usr/bin/env bash
# Pull the latest code, rebuild the client and restart the server.
# Run on the VM as the ubuntu user (it uses sudo): bash /opt/firetech/deploy/update.sh
set -euo pipefail
cd /opt/firetech
sudo -u firetech git pull --ff-only
sudo -u firetech npm ci --no-audit --no-fund
sudo -u firetech npm run build
sudo systemctl restart firetech
sleep 2
curl -fsS http://127.0.0.1:3000/api/v1/health && echo
