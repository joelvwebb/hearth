# Hearth on CasaOS

### Option A: docker compose (simplest)
1. Copy the `hearth` folder to the CasaOS machine, for example `/DATA/hearth-src`.
2. In a terminal on that machine:

       cd /DATA/hearth-src && docker compose up -d --build

3. Open your Hearth address, for example `https://family.example.com` (after the tunnel step below) and create the first account.

It appears in CasaOS as a running container. Stop, restart and view logs there, or with `docker compose logs -f`.

### Option B: CasaOS app tile
Build once with `docker build -t hearth:latest .`, then **+**, **Install a customized app**, **Import**, paste `casaos/docker-compose.yml`, **Install**.

## Backup
Back up both folders under `/DATA/AppData/hearth/`: `data` is encrypted, `config/secret` is the key. Keep the key somewhere separate from the data backup.

## Cloudflare Tunnel
In Cloudflare Zero Trust, open your tunnel, then **Public hostname**, then **Add**:
- Subdomain `family`, domain `example.com` (use your own)
- Service type `HTTP`, URL `<casaos-ip>:8787` (or `localhost:8787` if cloudflared runs on the same CasaOS box in host network mode; if it runs in its own container use the machine's LAN IP)

Cloudflare supplies the certificate and sends `X-Forwarded-Proto: https`, which is why the compose file sets `TRUST_PROXY=1`. With that setting the app refuses plain `http`, so `http://<casaos-ip>:8787` on the LAN shows "Use https". Use the tunnel address everywhere, including at home. For a quick LAN test, set `TRUST_PROXY` to `0`, then back to `1`.

The Android apps ask for this address the first time they open.

## Update
Copy the new files over, run the `docker build` again, then restart the app in CasaOS.
