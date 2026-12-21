# Hosting Abeo Support on a WebHostUK server

This guide takes a new WebHostUK Linux VPS to a working helpdesk at
`https://support.abeogroup.co.uk` (use whatever address you choose). It uses the
production stack in [`deploy/`](../deploy): an HTTPS proxy (Caddy, with free
Let's Encrypt certificates), the web app, the background worker, PostgreSQL,
Redis and nightly database backups, all started with one command.

Allow about an hour, most of it waiting for the server and DNS.

## 1. Choose the right plan

Abeo Support runs in Docker, which needs a server where you have **root
access**. That rules out WebHostUK's shared (cPanel) and reseller hosting: you
cannot install Docker, PostgreSQL or Redis there.

Use a **Linux Cloud VPS** (or a dedicated server). As listed on
[webhostuk.co.uk/vps-hosting.html](https://www.webhostuk.co.uk/vps-hosting.html)
in December 2026:

| Plan | vCPU | RAM | NVMe | From | Fit |
| --- | --- | --- | --- | --- | --- |
| Ganymede | 2 | 2 GB | 50 GB | £49/month | Works for a small team, little headroom |
| **Callisto** | 4 | 4 GB | 80 GB | £69/month | **Recommended** |
| Europa | 8 | 8 GB | 100 GB | £79/month | Room to grow |

Their VPS plans are *fully managed*, come with AlmaLinux 8 and offer a free
cPanel/WHM or Webuzo licence. **Before you order, ask WebHostUK sales or support:**

1. "Can I run Docker on this VPS?" (it must be a KVM/full virtual machine, not
   OpenVZ/container-based).
2. "Can you provision it **without cPanel/WHM, Webuzo or Plesk**?" A control
   panel runs its own web server on ports 80 and 443, which is where the
   helpdesk's HTTPS proxy wants to be. If they can't, use the
   [cPanel variant](#appendix-a-server-that-already-has-cpanel) at the end.
3. "Can it be AlmaLinux 9 (or Ubuntu 24.04)?" AlmaLinux 8 works fine; a newer
   release gets security updates for longer.

## 2. Point the domain at the server

When the VPS is ready, WebHostUK emails its IP address. Wherever the DNS for
`abeogroup.co.uk` is managed, add:

| Type | Name | Value |
| --- | --- | --- |
| A | `support` | the VPS IP address |

Do this early: the HTTPS certificate can only be issued once the name resolves
to the server. Check with `nslookup support.abeogroup.co.uk`.

## 3. Install Docker

Sign in to the server over SSH as root (the details are in WebHostUK's welcome
email; keep them to yourself). On **AlmaLinux 8 or 9**
([Docker's own instructions](https://docs.docker.com/engine/install/rhel/)):

```sh
dnf -y remove docker docker-client docker-client-latest docker-common docker-latest \
  docker-latest-logrotate docker-logrotate docker-engine podman runc
dnf -y install dnf-plugins-core git
dnf config-manager --add-repo https://download.docker.com/linux/rhel/docker-ce.repo
dnf -y install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
docker run --rm hello-world
```

If asked to accept Docker's GPG key, check the fingerprint is
`060A 61C5 1B55 8A7F 742B 77AA C52F EB6B 621E 9F35`.

On **Ubuntu** use <https://docs.docker.com/engine/install/ubuntu/> instead.

### Firewall

Open the web ports (SSH stays open):

```sh
firewall-cmd --permanent --add-service=http --add-service=https
firewall-cmd --reload
```

If the server uses **CSF** (common on WebHostUK servers), ask their support to
enable CSF's Docker support (`DOCKER = "1"`) and allow the Docker networks
(`172.16.0.0/12`); otherwise CSF can cut the containers off from each other.
Since this is a managed server, their support can do any of these steps for you.

## 4. Get Abeo Support onto the server

```sh
mkdir -p /opt && cd /opt
git clone https://github.com/qboxdevs/support-desk.git abeo-support
cd abeo-support/deploy
cp .env.example .env
chmod 600 .env
```

## 5. Fill in the settings

Make two random values:

```sh
openssl rand -hex 32   # use for POSTGRES_PASSWORD
openssl rand -hex 16   # use for SETUP_TOKEN
```

Edit `.env` (`nano .env`) and set at least:

| Setting | Value |
| --- | --- |
| `APP_URL` | `https://support.abeogroup.co.uk` (must start with `https://`) |
| `ACME_EMAIL` | An address that should get certificate expiry warnings |
| `POSTGRES_PASSWORD` | The first random value |
| `SETUP_TOKEN` | The second random value |

Leave the rest as they are. Settings for the support@abeogroup.co.uk mailbox
will be added here when the email channel (step 3 of the build) ships.

## 6. Start it

```sh
docker compose up -d
docker compose ps        # every service should be "running" / "healthy"
```

The first start downloads the images and takes a minute or two. Caddy then
requests the HTTPS certificate; `docker compose logs caddy` shows its progress.

> **If the image download says "unauthorized" or "not found":** the image is
> published by GitHub Actions each time code reaches the `main` branch, so the
> first release must be merged first. If the package is private, either make it
> public on GitHub (Packages → support-desk → Package settings) or sign in once
> on the server with `docker login ghcr.io` using a GitHub token that only has
> `read:packages`. As a last resort, build the image on the server with
> `docker build -t abeo-support:local /opt/abeo-support`, set
> `ABEO_IMAGE=abeo-support:local` in `.env`, and run `docker compose up -d` again.

## 7. Create the first owner

Open `https://support.abeogroup.co.uk/setup`, enter the `SETUP_TOKEN`, and
create the first account owner with your own name, email and password. The
page switches itself off once an agent exists.

## 8. Backups

The `backup` service writes a compressed database dump to
`/opt/abeo-support/deploy/backups/` every night at `BACKUP_TIME` (02:30 UK time
by default) and keeps `BACKUP_KEEP_DAYS` days (14). Everything (tickets, agents,
settings, the logo) lives in the database, so these dumps are a full backup.

- Take one now: `docker compose exec backup /bin/sh /backup.sh now`
- See recent runs: `docker compose logs backup`
- **Keep a copy off the server.** Ask WebHostUK whether their backup service
  covers `/opt/abeo-support/deploy/backups`, or copy the folder elsewhere
  (for example `rsync` or `rclone` to another server or cloud storage).

To restore (this replaces all current data):

```sh
cd /opt/abeo-support/deploy
./restore.sh backups/abeo-20270101-023000.dump
```

## 9. Updating

```sh
cd /opt/abeo-support
git pull                       # picks up changes to deploy/ files
cd deploy
docker compose pull            # fetches the newest app image
docker compose up -d           # restarts what changed; migrations run automatically
```

Take a backup first (step 8). To control exactly which version runs, set
`ABEO_IMAGE=ghcr.io/qboxdevs/support-desk:sha-<commit>` in `.env`; to roll back,
set it to the previous tag and run `docker compose up -d`.

## Day-to-day commands

Run these from `/opt/abeo-support/deploy`:

| Task | Command |
| --- | --- |
| Status | `docker compose ps` |
| Logs (follow) | `docker compose logs -f web worker` |
| Restart | `docker compose restart web worker` |
| Stop / start | `docker compose down` / `docker compose up -d` (data is kept) |
| Health check | `curl -s http://127.0.0.1:3000/api/health` |
| Disk use | `docker system df`, `du -sh backups` |

Containers restart automatically after a crash or a server reboot. Logs are
capped at 50 MB per service.

## Appendix: a server that already has cPanel

If the VPS must keep cPanel/WHM, Apache owns ports 80/443, so turn off the
built-in proxy and let Apache forward to the app instead.

1. In `deploy/.env` set `COMPOSE_PROFILES=` (empty). `ACME_EMAIL` can be any
   value. Run `docker compose up -d`. The app now listens on `127.0.0.1:3000`
   only.
2. In WHM, create an account for `support.abeogroup.co.uk` and let AutoSSL
   issue its certificate.
3. Add an Apache include for that domain, for example
   `/etc/apache2/conf.d/userdata/ssl/2_4/<cpanel-user>/support.abeogroup.co.uk/abeo.conf`:

   ```apache
   ProxyPreserveHost On
   RequestHeader set X-Forwarded-Proto "https"
   ProxyPass / http://127.0.0.1:3000/
   ProxyPassReverse / http://127.0.0.1:3000/
   ```

   and a redirect to HTTPS in the matching `std/2_4/...` folder:

   ```apache
   Redirect permanent / https://support.abeogroup.co.uk/
   ```

4. Run `/scripts/rebuildhttpdconf && /scripts/restartsrv_httpd`.

`ProxyPreserveHost On` matters: the app checks that form posts come from its
own address. WebHostUK support can make these Apache changes for you, and should
confirm `mod_proxy` and `mod_headers` are enabled.
