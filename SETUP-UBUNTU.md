# NSU Plagiarism Checker - Ubuntu Setup & Deployment Guide

This document is the **master runbook** for deploying the NSU Plagiarism Checker on a fresh **Ubuntu / Debian** machine (for example, a dedicated faculty PC at North South University).

It mirrors the Windows runbook in [SETUP.md](SETUP.md), adapted for Linux, and uses the helper scripts [start.sh](start.sh) and [stop.sh](stop.sh).

Follow these steps in order, top to bottom.

---

## Phase 1: Verify & Install Core Dependencies

Open a terminal and check whether the tools are already installed:

```bash
git --version
python3 --version
node --version
ollama --version
cloudflared --version
```

If any command errors (for example, "command not found"), install that specific tool. Otherwise skip it.

1. **Git**:
   ```bash
   sudo apt update
   sudo apt install -y git
   ```
2. **Python 3.11 or 3.12 (with venv support)**:
   ```bash
   sudo apt install -y python3 python3-venv python3-pip
   ```
   If your Ubuntu ships a different default Python, install a specific version (example for 3.12):
   ```bash
   sudo apt install -y python3.12 python3.12-venv
   ```
3. **Node.js 20+ (LTS)** via NodeSource:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt install -y nodejs
   ```
4. **Ollama**:
   ```bash
   curl -fsSL https://ollama.com/install.sh | sh
   ```
   The installer registers a systemd service, so Ollama is typically already running after install. Verify:
   ```bash
   systemctl is-active ollama
   ```
5. **Cloudflared** (official Cloudflare `.deb`):
   ```bash
   curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg \
     | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
   echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main" \
     | sudo tee /etc/apt/sources.list.d/cloudflared.list
   sudo apt update && sudo apt install -y cloudflared
   ```
   Alternatively, download the latest `cloudflared-linux-amd64.deb` from the
   [Cloudflare downloads page](https://github.com/cloudflare/cloudflared/releases) and run `sudo dpkg -i cloudflared-linux-amd64.deb`.

---

## Phase 2: AI Model Setup

Pull the models once (Ollama must be running):

```bash
ollama pull nomic-embed-text
```

If your project version still uses text explanations, also pull the LLM:

```bash
ollama pull llama3.2:3b
```

Confirm they are present:

```bash
ollama list
```

---

## Phase 3: Project Clone & Setup

1. Clone the repository into a directory of your choice:
   ```bash
   cd ~
   git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
   cd NSU-Plaigarism-Checker
   ```

2. **Set up the Backend (Python):**
   ```bash
   cd backend
   python3 -m venv venv
   source venv/bin/activate
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   deactivate
   cd ..
   ```

3. **Set up the Frontend (React):**
   ```bash
   cd frontend
   npm ci
   cd ..
   ```

At this point you can smoke-test the stack locally with `./start.sh` (see Phase 6). Ensure `http://localhost:5173` loads before configuring the public tunnel.

---

## Phase 4: Construct the Cloudflare Tunnel

This bridges the local server to the public domain `nsu-plagiarism-checker.me` without opening any router ports.

1. Log in to Cloudflare (opens a browser; select the `nsu-plagiarism-checker.me` zone):
   ```bash
   cloudflared tunnel login
   ```

2. Check whether the tunnel already exists (it may have been created on another machine
   for the same Cloudflare account):
   ```bash
   cloudflared tunnel list
   ```
   - If `nsu-tunnel` is **not** listed, create it:
     ```bash
     cloudflared tunnel create nsu-tunnel
     ```
     Note the **Tunnel UUID** it prints, along with the credentials file path
     (`~/.cloudflared/<UUID>.json`).
   - If `nsu-tunnel` **is** already listed, just note its **Tunnel UUID** from the list
     output and reuse it (do not create a second tunnel). You will recreate the local
     credentials file in Phase 5 if it is missing.

3. Route the custom domain to this tunnel:
   ```bash
   cloudflared tunnel route dns nsu-tunnel nsu-plagiarism-checker.me
   ```
   If it is already routed, you will see a message like
   `nsu-plagiarism-checker.me is already configured to route to your tunnel` — that is fine.

> The tunnel name `nsu-tunnel` is the default expected by `start.sh`. If you use a
> different name, pass it via the `CF_TUNNEL_NAME` environment variable when running
> `start.sh` (see Phase 6).

---

## Phase 5: Tunnel Configuration

### 5a. Ensure the credentials file exists

After `cloudflared tunnel login` (Phase 4) you will have `~/.cloudflared/cert.pem`.
You also need the per-tunnel credentials file `~/.cloudflared/<YOUR_UUID>.json`.

- If you ran `cloudflared tunnel create nsu-tunnel` **on this machine**, the JSON file
  was created automatically — skip to 5b.
- If you are **reusing a tunnel created on another machine** (so `cloudflared tunnel list`
  shows it, but `~/.cloudflared/<YOUR_UUID>.json` does not exist), recreate the JSON from
  the tunnel token:

  ```bash
  # Decode the token to view the values (a = AccountTag, s = TunnelSecret, t = TunnelID)
  cloudflared tunnel token nsu-tunnel | base64 -d | python3 -m json.tool
  ```

  Then create `~/.cloudflared/<YOUR_UUID>.json` mapping those fields:

  ```json
  {
    "AccountTag": "<value of a>",
    "TunnelSecret": "<value of s>",
    "TunnelID": "<value of t / YOUR_UUID>"
  }
  ```

  Lock down its permissions:
  ```bash
  chmod 600 ~/.cloudflared/<YOUR_UUID>.json
  ```

### 5b. Create the tunnel config

1. Create the config file at `~/.cloudflared/config.yml`.
2. Paste the following, replacing `<YOUR_UUID>` with the Tunnel UUID from Phase 4 and
   `<YourUsername>` with your Linux username:

   ```yaml
   tunnel: <YOUR_UUID>
   credentials-file: /home/<YourUsername>/.cloudflared/<YOUR_UUID>.json

   ingress:
     - hostname: nsu-plagiarism-checker.me
       service: http://localhost:5173
     - service: http_status:404
   ```

3. Validate the config:
   ```bash
   cloudflared tunnel ingress validate
   ```
   You should see `OK`.

The frontend already allows the public host: `frontend/vite.config.ts` sets
`host: true` and `allowedHosts: ['nsu-plagiarism-checker.me']`, so Vite serves the
domain directly through the tunnel.

> **This machine is already configured.** Tunnel `nsu-tunnel`
> (`0c6f538a-87f8-4b91-84ad-6ace427d2bb6`) is created, DNS-routed, and its
> `~/.cloudflared/config.yml` + credentials file are in place. You can go straight
> to Phase 6 and run `./start.sh`.

---

## Phase 6: Launch & Stop

From the project root:

```bash
./start.sh
```

`start.sh` will:

- Verify the backend venv and frontend dependencies exist.
- Start **Ollama** only if it is not already running (a systemd-managed Ollama is left as-is).
- Start the **backend** (uvicorn on `127.0.0.1:8000`).
- Start the **frontend** (Vite on `0.0.0.0:5173`).
- Start the **Cloudflare tunnel** (`nsu-tunnel`).

All processes run in the background. PID files and logs are written to `./.run/`:

- `.run/backend.log`, `.run/frontend.log`, `.run/cloudflared.log`, `.run/ollama.log`

URLs after launch:

- Frontend: `http://localhost:5173`
- Backend docs: `http://127.0.0.1:8000/docs`
- Backend health: `http://127.0.0.1:8000/api/health`
- Public: `https://nsu-plagiarism-checker.me`

To stop everything:

```bash
./stop.sh
```

`stop.sh` stops the frontend, backend, and tunnel. It only stops Ollama if `start.sh`
started it; a systemd-managed Ollama is left running.

### Custom tunnel name

```bash
CF_TUNNEL_NAME=my-other-tunnel ./start.sh
```

### Optional: run the tunnel as a boot-persistent service

If you want the tunnel to start automatically on boot (independent of `start.sh`):

```bash
sudo cloudflared service install
sudo systemctl enable --now cloudflared
```

When the tunnel runs as a systemd service, do **not** also start it via `start.sh`
(remove or comment the tunnel step, or just let the service own it) to avoid two
instances of the same tunnel.

---

## Phase 7: WAF Security Bouncer (NSU Network Only)

To prevent off-campus access to the heavy AI process, restrict traffic at Cloudflare.
This is identical to the Windows runbook; see [SETUP.md](SETUP.md) Phase 6 for full detail.

1. Ask NSU IT for the Campus Wi-Fi public IP range (for example, `103.26.0.0/16`).
2. Cloudflare Dashboard: **Security** -> **WAF** -> **Custom Rules**.
3. Create a rule:
   - **Name:** "Block non-NSU Traffic"
   - **Field:** `IP Source Address`
   - **Operator:** `is not in`
   - **Value:** the NSU IP block (or exact IP).
   - **Action:** `Block`
4. **Deploy**.

**Done.** As long as `./start.sh` is running (and the tunnel is up), the campus has full,
secured access at `https://nsu-plagiarism-checker.me`.

---

## Troubleshooting

### `start.sh` says the venv or Vite is missing
Re-run Phase 3 (`python3 -m venv venv && pip install -r requirements.txt`, and `npm ci`).

### Backend health check never passes
Check `.run/backend.log`. Confirm Ollama is running (`ollama list`) and the models are pulled.

### Tunnel not connecting
Check `.run/cloudflared.log`. Confirm `~/.cloudflared/config.yml` has the correct UUID and
credentials path, and that DNS was routed (`cloudflared tunnel route dns nsu-tunnel nsu-plagiarism-checker.me`).

### Port already in use (5173 / 8000)
Run `./stop.sh` to clear stray processes (it falls back to stopping whatever listens on those ports), then start again.

### Permission denied running the scripts
Make them executable: `chmod +x start.sh stop.sh`.
