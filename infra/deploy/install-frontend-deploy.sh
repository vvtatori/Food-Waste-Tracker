#!/usr/bin/env bash
# Run once as ubuntu on the existing EC2 instance: bash install-frontend-deploy.sh
set -euo pipefail

root="/var/www/food-waste-tracker"
source_dir="$(cd -- "$(dirname -- "$0")" && pwd)"

if [[ ! -s "$root/index.html" ]]; then
  echo "The existing site was not found at $root. Stopping without changes." >&2
  exit 1
fi

if ! id food-waste-publisher >/dev/null 2>&1; then
  sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin food-waste-publisher
fi

sudo install -d -m 0755 /usr/local/lib/food-waste-tracker
sudo install -m 0755 "$source_dir/pull-frontend.sh" /usr/local/lib/food-waste-tracker/pull-frontend.sh
# Only the static website directory is writable by the updater, not the backend or DB.
sudo chown -R --no-dereference food-waste-publisher:food-waste-publisher "$root"

sudo tee /etc/systemd/system/food-waste-frontend.service >/dev/null <<'EOF'
[Unit]
Description=Publish the latest Food Waste Tracker frontend
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
User=food-waste-publisher
Group=food-waste-publisher
ExecStart=/usr/local/lib/food-waste-tracker/pull-frontend.sh
StateDirectory=food-waste-frontend
ReadWritePaths=/var/www/food-waste-tracker
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
UMask=0022
TimeoutStartSec=100
EOF

sudo tee /etc/systemd/system/food-waste-frontend.timer >/dev/null <<'EOF'
[Unit]
Description=Check for a new Food Waste Tracker frontend release

[Timer]
OnBootSec=20s
OnUnitInactiveSec=90s
AccuracySec=5s

[Install]
WantedBy=timers.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now food-waste-frontend.timer
sudo systemctl start food-waste-frontend.service
systemctl list-timers --all food-waste-frontend.timer
