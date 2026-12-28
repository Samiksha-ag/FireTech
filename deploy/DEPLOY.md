# Putting FireTech online (₹0)

FireTech runs on one Oracle Cloud "Always Free" VM. **Caddy** serves the built
client and passes `/api` and `/socket.io` to the Node server on the same
machine. Everything lives on one domain, so cookies and CORS stay simple.
Caddy gets a free HTTPS certificate on its own. The database stays on MongoDB
Atlas (M0, free).

```
player ──https──▶ Caddy :443 ──┬─ /            → /opt/firetech/client/dist (static)
                               └─ /api, /socket.io → Node 127.0.0.1:3000 ──▶ Atlas
```

Budget about an hour the first time. Commands marked **laptop** run in
**PowerShell** on your computer (Windows 11 has `ssh` built in); everything else
runs on the VM over SSH.

## 1. Accounts you need

- **Oracle Cloud** (cloud.oracle.com): the free tier needs a card for
  verification, but Always Free resources are never charged.
- **DuckDNS** (duckdns.org): sign in with GitHub and create a subdomain, such as
  `firetech-play`. That gives `firetech-play.duckdns.org`, which this guide
  calls `YOUR_DOMAIN`.
- **MongoDB Atlas**: the cluster you already use.

## 2. Create the VM

1. **laptop:** make an SSH key just for this VM. The private key stays on your
   laptop and must never go into the repo.
   ```powershell
   ssh-keygen -t ed25519 -f $HOME\.ssh\firetech_oracle -C firetech-vm
   Get-Content $HOME\.ssh\firetech_oracle.pub      # this public part is what Oracle gets
   ```
   It asks for a passphrase: choose one and remember it (it protects the key if
   the laptop is lost).
2. Oracle console → **Compute → Instances → Create instance**:
   - Image: **Canonical Ubuntu 24.04**.
   - Shape: **Ampere → VM.Standard.A1.Flex**, 2 OCPU and 12 GB RAM (free up to
     4 OCPU / 24 GB). If it says "out of capacity", try another availability
     domain or try again later.
   - Networking: keep "Assign a public IPv4 address" on.
   - SSH keys: **Paste public key**, using the `.pub` text from step 1.
3. When it is Running, copy its **Public IP address**.
4. DuckDNS: put that IP on your subdomain and click **update ip**.

## 3. Open ports 80 and 443

Oracle blocks traffic in two places, and both need opening.

1. Console → the instance → **Subnet → Security List → Add Ingress Rules**:
   Source `0.0.0.0/0`, TCP, destination ports `80,443`.
2. On the VM, Oracle's Ubuntu image has its own firewall rules:
   ```powershell
   ssh -i $HOME\.ssh\firetech_oracle ubuntu@PUBLIC_IP   # laptop, PowerShell
   ```
   The first time it asks "Are you sure you want to continue connecting?": type
   `yes`. The prompt changes to `ubuntu@...`, so you are now on the VM:
   ```bash
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo netfilter-persistent save
   ```

## 4. Install Node, git and Caddy

```bash
sudo apt update && sudo apt -y upgrade
curl -fsSL https://deb.nodesource.com/setup_26.x | sudo -E bash -
sudo apt install -y nodejs git
node -v                                    # v26.x

sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

## 5. Get the code and build it

The server runs as its own user, `firetech`, which has no login and no sudo.

```bash
sudo useradd --system --create-home --home-dir /var/lib/firetech --shell /usr/sbin/nologin firetech
sudo git clone https://github.com/YOUR_GITHUB_USER/FireTech.git /opt/firetech
sudo chown -R firetech:firetech /opt/firetech
cd /opt/firetech
sudo -u firetech npm ci --no-audit --no-fund
```

If the repo is private, git asks for a password. Use a GitHub **fine-grained
token** (Settings → Developer settings → Fine-grained tokens) with read-only
"Contents" access to this one repo, not your GitHub password.

Two build settings go into a VM-only file that git ignores:

- **Contact address** for the Privacy and Terms pages: use a project address
  (for example a new Gmail made for FireTech) rather than a personal one.
- **Site address**, so a shared link shows the FireTech picture and text
  (WhatsApp, LinkedIn, Instagram, X need the full `https://` address).

```bash
printf 'VITE_CONTACT_EMAIL=your-project-address@example.com\nVITE_SITE_URL=https://YOUR_DOMAIN\n' | sudo -u firetech tee /opt/firetech/client/.env.production.local
sudo -u firetech npm run build              # creates client/dist
grep -o 'og:image" content="[^"]*"' client/dist/index.html   # should show https://YOUR_DOMAIN/og.jpg
```

## 6. Server settings

```bash
sudo mkdir -p /etc/firetech
sudo cp /opt/firetech/deploy/firetech.env.example /etc/firetech/firetech.env
sudo nano /etc/firetech/firetech.env
sudo chown root:firetech /etc/firetech/firetech.env && sudo chmod 640 /etc/firetech/firetech.env
```

Fill these in:

- `MONGODB_URI`: from Atlas → Connect → Drivers.
- `JWT_SECRET`: the output of `openssl rand -hex 32`.
- `CORS_ORIGINS=https://YOUR_DOMAIN`. Reset links in emails point here too (or set `APP_URL`).
- `SMTP_USER` and `SMTP_PASS`: the FireTech Gmail and an **App Password**. Password-reset emails are sent from that address, about 500 a day at most. To get one:
  1. Sign in to that Gmail, then go to Google Account → Security and turn on **2-Step Verification**.
  2. Open myaccount.google.com/apppasswords, create one named "FireTech VM", and paste the 16 letters into `SMTP_PASS`. It works only for sending mail and can be revoked there at any time.
  3. Never use the Gmail password itself.

This file is the production `.env`. It stays on the VM only.

**Atlas → Network Access:** add the VM's public IP. Once everything works,
delete the `0.0.0.0/0` entry.

## 7. Start the server

```bash
sudo cp /opt/firetech/deploy/firetech.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now firetech
sudo systemctl status firetech --no-pager     # active (running)
curl -s http://127.0.0.1:3000/api/v1/health   # {"ok":true,"liveMatches":0,"online":0}
journalctl -u firetech -f                     # live logs (Ctrl+C to stop)
```

The log line `firetech server listening … storage: "mongodb"` means it reached
Atlas.

## 8. Put Caddy in front

```bash
sed 's/your-name.duckdns.org/YOUR_DOMAIN/' /opt/firetech/deploy/Caddyfile | sudo tee /etc/caddy/Caddyfile
sudo systemctl reload caddy
journalctl -u caddy --no-pager | tail -20      # "certificate obtained successfully"
```

Open `https://YOUR_DOMAIN` on your phone (on mobile data, not Wi-Fi) and on your
laptop. Try **Forgot password?** once to check the email arrives (and isn't in spam). Then:

- create an account,
- add each other as friends by UID,
- make a party,
- play a match.

That is the worldwide test: anyone with the link can now play.

## 9. Overnight WebSocket check

Leave the game open on one device overnight. The next morning, check that it
is still connected, and look for disconnects:

```bash
journalctl -u firetech --since "12 hours ago" | grep -i -E "disconnect|error" | tail -20
```

## 10. Capacity check

This runs 100 scripted players against a second, throwaway server, so real
accounts are never touched. Start it with dev auth and in-memory storage on
port 3100:

```bash
cd /opt/firetech
sudo -u firetech env ENV_FILE=none PORT=3100 node server/src/index.js --dev-auth &
sudo -u firetech node server/scripts/bot-client.js --url http://127.0.0.1:3100 --count 100 --loop --quiet &
top          # watch %CPU and memory for "node" for a few minutes, then q
kill %2 %1   # stop the bots, then the test server
```

Write down the CPU and memory you saw. As a rough guide, staying under 50% CPU
with 100 players means the VM has plenty of room.

## Voice relay (optional)

Voice calls go straight between players. Most home and mobile networks allow
that, but some college and office networks don't, and those players see
"can't connect" next to a teammate. A relay on the VM fixes it. The audio
stays encrypted end to end; the relay only forwards it.

```bash
sudo apt install -y coturn
openssl rand -hex 32          # the shared secret: copy it
sudo nano /etc/turnserver.conf
```

Put this in the file (replace the two values):

```
listening-port=3478
fingerprint
use-auth-secret
static-auth-secret=THE_SECRET
realm=YOUR_DOMAIN
min-port=49160
max-port=49200
no-cli
no-multicast-peers
denied-peer-ip=10.0.0.0-10.255.255.255
denied-peer-ip=172.16.0.0-172.31.255.255
denied-peer-ip=192.168.0.0-192.168.255.255
```

On Oracle, the VM sits behind NAT: add `external-ip=PUBLIC_IP/PRIVATE_IP` (the
private one is in `ip -4 addr show`).

On Azure it does too: add the same `external-ip=PUBLIC_IP/PRIVATE_IP` line. Open the
ports in the VM's Network settings (inbound port rules: **3478** TCP and UDP,
and **49160-49200** UDP). Ubuntu on Azure has no firewall of its own, so skip
the `iptables` lines below; just enable coturn.

Behind NAT, also add `allowed-peer-ip=PRIVATE_IP`. When both players relay,
coturn sends from one relay port to the other through its own private address,
and the `denied-peer-ip` ranges above would otherwise block that.

Open the ports in both places, like step 3: Security List ingress for **TCP
and UDP 3478** and **UDP 49160-49200**, and on the VM:

```bash
sudo iptables -I INPUT 6 -p udp --dport 3478 -j ACCEPT
sudo iptables -I INPUT 6 -p tcp --dport 3478 -j ACCEPT
sudo iptables -I INPUT 6 -p udp --dport 49160:49200 -j ACCEPT
sudo netfilter-persistent save
sudo systemctl enable --now coturn
```

Then add to `/etc/firetech/firetech.env` and restart the server:

```
TURN_URLS=turn:YOUR_DOMAIN:3478?transport=udp,turn:YOUR_DOMAIN:3478?transport=tcp
TURN_SECRET=THE_SECRET
```

## Updating after a push

```bash
bash /opt/firetech/deploy/update.sh
```

This pulls, installs, rebuilds the client, restarts the server and prints the
health check. Live matches are saved and picked up again after the restart, but
players see a few seconds of "reconnecting", so update when few people are
playing.

## Moderation on the VM

```bash
cd /opt/firetech
sudo -u firetech env ENV_FILE=/etc/firetech/firetech.env npm run reports
sudo -u firetech env ENV_FILE=/etc/firetech/firetech.env npm run delete-account -- 123456789
sudo -u firetech env ENV_FILE=/etc/firetech/firetech.env npm run moderate -- suspend 123456789 7 offensive name
```

The same commands work on your laptop, where they use `server/.env`.

## Announcements (Mail)

A mail in every player's 📬 inbox, optionally with coins (at most 1000).
Players get it the next time they open the game, or after their next match
(within 5 minutes). Each player can claim the coins once.

```bash
cd /opt/firetech
sudo -u firetech env ENV_FILE=/etc/firetech/firetech.env npm run announce -- send --title "Weekend event" --body "Play a Squad match with friends!" --coins 100 --days 7
sudo -u firetech env ENV_FILE=/etc/firetech/firetech.env npm run announce -- list
sudo -u firetech env ENV_FILE=/etc/firetech/firetech.env npm run announce -- stop news-xxxxxxx
```

## Tech Pass seasons

The Tech Pass runs in seasons, set in `shared/constants/pass.js` (`PASS_SEASONS`).
Season 1 "Ignition" runs from 26 Dec 2026 to 1 Mar 2027, Season 2 "Neon Circuit"
from 1 Mar 2027 to 1 May 2027 (India time). Season 3 is needed before 1 May 2027.

- When a season ends, every tier a player reached but did not claim is paid out by
  itself the next time they open the game. Nothing is lost.
- Between seasons the lobby card hides and the pass page says the next one is coming.
- A new season needs its own exclusive items in `shared/constants/wardrobe.js`
  (`passItem(..., 's2')`) and an entry in `PASS_SEASONS` that starts when the last
  one ends. Then push and run `bash /opt/firetech/deploy/update.sh` as usual.
- Nothing in the pass is sold: the only way up is to play matches.

## Backups

Atlas M0 (the free tier) keeps no backups of its own, so the VM copies the whole
database every night at 03:00 India time into `/var/backups/firetech`, one gzipped
file per night (`firetech-2026-12-28_2130.ndjson.gz`, UTC time), keeping the newest 14.
A backup holds player data (emails, password hashes): never commit one, never
share one. `.gitignore` already keeps `backups/` and `*.ndjson.gz` out of git.

Set it up once, on the VM:

```bash
sudo install -d -o firetech -g firetech -m 750 /var/backups/firetech
sudo cp /opt/firetech/deploy/firetech-backup.service /opt/firetech/deploy/firetech-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now firetech-backup.timer
sudo systemctl start firetech-backup.service && sudo journalctl -u firetech-backup -n 20 --no-pager
```

The last line takes a backup straight away and prints `Backup saved: ...` with the
document count of each collection. Check the timer with `systemctl list-timers firetech-backup`
and the files with:

```bash
cd /opt/firetech && sudo -u firetech env ENV_FILE=/etc/firetech/firetech.env npm run backup -- --dir /var/backups/firetech --list
```

### A copy off the VM (weekly, on your laptop)

If the VM itself is lost, its backups go with it. Once a week, copy them to your
laptop (outside the repo). The ubuntu user first needs to read the folder, once:
`sudo usermod -aG firetech ubuntu`, then log out and back in. In PowerShell:

```powershell
mkdir C:\dev\FireTech-backups -Force; scp -i $HOME\.ssh\YOUR_KEY "ubuntu@YOUR_VM_IP:/var/backups/firetech/*.ndjson.gz" C:\dev\FireTech-backups\
```

### Restoring

Stop the server first: its cache would write over what comes back. The first
command only shows what is in the file. `--replace` empties those collections
before filling them, so everything played since that backup is gone.

```bash
sudo systemctl stop firetech
cd /opt/firetech && sudo -u firetech env ENV_FILE=/etc/firetech/firetech.env npm run restore -- /var/backups/firetech/<file>
cd /opt/firetech && sudo -u firetech env ENV_FILE=/etc/firetech/firetech.env npm run restore -- /var/backups/firetech/<file> --yes --replace
sudo systemctl start firetech
```

Without `--replace` a restore refuses to touch a database that already has data,
so restoring into a fresh, empty Atlas cluster needs only `--yes`.

## Uptime monitoring (free)

`/api/v1/health` answers 200 with `"db":"up"` while all is well, and **503** when the
server has lost Atlas. If the server is down, Caddy answers 502. Either way a monitor sees it.

- **UptimeRobot** (free, checks every 5 minutes): New monitor → HTTP(s) →
  URL `https://YOUR_DOMAIN/api/v1/health` → alert contact: your email.
  It emails when the site goes down and again when it is back.
- **Healthchecks.io** (free) for the backups: New check → name `firetech-backup`,
  period 1 day, grace 2 hours → copy its ping URL (`https://hc-ping.com/...`). On the VM,
  `sudo nano /etc/firetech/firetech.env` and add `BACKUP_PING_URL=<that URL>`. Then
  `sudo systemctl start firetech-backup.service`: the check turns green. A failed backup,
  or a night with none, sends an email. Treat the ping URL like a password.
