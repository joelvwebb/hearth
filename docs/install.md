# Install and update

Hearth is a single Node process that serves the app and stores everything in one encrypted file. Pick the route that matches your machine.

| Route | Best for |
|---|---|
| [Docker Compose](#docker-compose) | Most people |
| [CasaOS](#casaos) | CasaOS or ZimaOS home servers |
| [Node and Caddy](#node-and-caddy) | A plain Linux box without Docker |
| [Cloudflare Tunnel](#cloudflare-tunnel) | Reaching it from outside with no open router ports |

## Settings

Set these as environment variables.

| Variable | Default | Meaning |
|---|---|---|
| `HEARTH_SECRET` | none | Encryption key for the data file. 24+ random characters. **Required when `NODE_ENV=production`.** In the Docker image, `auto` (or empty) generates one into `/config/secret` on first start. |
| `NODE_ENV` | none | `production` turns on the safety checks: a secret is required, and plain HTTP behind a proxy is refused. The Docker image sets it. |
| `PORT` | `8787` | Port to listen on. |
| `HOST` | `0.0.0.0` | Address to bind. Use `127.0.0.1` when a proxy on the same machine fronts it. |
| `TRUST_PROXY` | `0` | Set `1` when HTTPS is added by a proxy or tunnel in front of Hearth. It then trusts `X-Forwarded-Proto` and refuses requests that did not arrive over HTTPS. |
| `DATA` | `server/data.enc` (production) | Path of the encrypted data file. |
| `CONTENT_DIR` | next to `DATA` | Another folder, for example on a second drive, for photos and attachments. See [Storing photos on another drive](#storing-photos-on-another-drive). |
| `HEARTH_OPEN_SIGNUP` | `0` | `1` lets anyone create an account without the household code. Leave it off. |

Generate a secret with `openssl rand -base64 48`.

## Docker Compose

```bash
git clone https://github.com/joelvwebb/hearth.git
cd hearth
docker compose up -d --build
```

The compose file stores data under `/DATA/AppData/hearth/` (the CasaOS convention). To keep it elsewhere, edit the two `volumes:` lines:

- `.../data` holds `data.enc`, the encrypted data.
- `.../config` holds `secret`, the key. **Keep a copy somewhere other than the data backup.**

Check it is healthy:

```bash
docker compose ps
curl -s http://localhost:8787/api/status   # needs TRUST_PROXY=0 or an https forwarded header
```

Then put HTTPS in front of it ([Cloudflare Tunnel](#cloudflare-tunnel) or [Caddy](#node-and-caddy)) and open the address. **The first account created becomes the admin.**

Prefer a prebuilt image? Every release publishes one:

```yaml
services:
  hearth:
    image: ghcr.io/joelvwebb/hearth:latest
    # ...same ports, environment and volumes as docker-compose.yml
```

## CasaOS

**Option A, compose (simplest).** Copy the folder to the machine (for example `/DATA/hearth-src`) and run `docker compose up -d --build` there. It then shows as a running container in CasaOS.

**Option B, app tile.** Build once with `docker build -t hearth:latest .`. In CasaOS choose **+ → Install a customized app → Import**, paste [`casaos/docker-compose.yml`](../casaos/docker-compose.yml), and press **Install**.

Back up both folders in `/DATA/AppData/hearth/`.

## Node and Caddy

You need Node 18 or newer and [Caddy](https://caddyserver.com).

1. Copy this folder to `/opt/hearth` and create a `hearth` user.
2. `sudo cp deploy/hearth.env.example /etc/hearth.env`, put a real secret in it, then `sudo chmod 600 /etc/hearth.env`.
3. `sudo cp deploy/hearth.service /etc/systemd/system/ && sudo systemctl enable --now hearth`
4. Point DNS for your domain at the machine and forward ports 80 and 443 to it.
5. Edit the domain in [`deploy/Caddyfile`](../deploy/Caddyfile), copy it to `/etc/caddy/Caddyfile`, and `sudo systemctl reload caddy`. Caddy fetches and renews the certificate itself.
6. Open your domain and create the first account.

The systemd unit runs as an unprivileged user with a read-only filesystem except for its own data.

## Cloudflare Tunnel

A tunnel gives you HTTPS and a public name without opening router ports.

1. In Cloudflare Zero Trust, open your tunnel, then **Public hostname → Add**.
2. Choose a subdomain and domain (for example `family.example.com`).
3. Service type **HTTP**, URL `<server-ip>:8787`. If `cloudflared` runs on the same machine in host network mode, `localhost:8787` works.
4. Make sure Hearth has `TRUST_PROXY=1` (the compose file sets it).

Use the HTTPS address everywhere, including at home. If you open `http://<server-ip>:8787` directly you will see "Use https.", which is the protection working.

If you see **502 Bad Gateway**, the service type is probably set to HTTPS. Hearth speaks plain HTTP on its port; Cloudflare adds the HTTPS.

You can also run the tunnel inside the compose file. See the commented `cloudflared` block in [`docker-compose.yml`](../docker-compose.yml).

## Storing photos on another drive

Photos and attachments can live in a different folder from the encrypted data, such as a large external drive.

1. Make the folder and put an empty marker file in it. Hearth refuses uploads if the marker is missing, so an unplugged drive never fills your system disk:
   ```bash
   sudo mkdir -p /media/drive/hearth-content && sudo touch /media/drive/hearth-content/.hearth-content
   ```
   The folder must be writable by user id 1000.
2. **Docker Compose:** add `- /media/drive/hearth-content:/content` under `volumes:` and `CONTENT_DIR: /content` under `environment:`, then `docker compose up -d`.
3. **CasaOS with `casaos-redeploy.sh`:** save the folder's path instead, then redeploy:
   ```bash
   echo /media/drive/hearth-content > /DATA/AppData/hearth-src/content-dir
   ```

Files uploaded earlier stay where they were and still open. New ones go to the new folder. Files remain encrypted. Back up this folder along with the data folder.

## Backup

Back up two things and keep them apart:

- the data folder (`data.enc`), and
- the secret (`config/secret` or your `HEARTH_SECRET`).

Each person can also download a backup under **More → Your data**.

## Update

```bash
cd hearth
git pull
docker compose up -d --build
```

Back up first. For a plain Node install, copy the new files over, then `sudo systemctl restart hearth`. Data is not touched by an update.

## Uninstall

`docker compose down`, then delete the data and config folders if you want the data gone for good.
