# NSU Plagiarism Checker - Linux / Ubuntu Setup

How to host the app on Ubuntu, from a clean machine to a public URL.
Public access uses a **Cloudflare Tunnel** — no router ports are opened.

> Windows users: see **[SETUP_WINDOWS.md](SETUP_WINDOWS.md)**.

---

## 1. Install dependencies

Check what you already have:

```bash
git --version
python3 --version
node --version
ollama --version
cloudflared --version
```

Install whatever is missing:

```bash
sudo apt update
sudo apt install -y git curl build-essential

# Python (use 3.11 or 3.12 — NOT 3.14, it breaks ChromaDB)
sudo apt install -y python3.12 python3.12-venv python3.12-dev

# Node.js 20+
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Ollama (installs and runs as a service)
curl -fsSL https://ollama.ai/install.sh | sh

# Cloudflared
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb -o /tmp/cloudflared.deb
sudo dpkg -i /tmp/cloudflared.deb
```

---

## 2. Get the AI model

```bash
ollama pull nomic-embed-text
```

---

## 3. Set up the project

```bash
cd ~
git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
cd NSU-Plaigarism-Checker

# Backend
cd backend
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cd ..

# Frontend
cd frontend
npm ci
cd ..

# Make the scripts runnable
chmod +x start.sh stop.sh
```

---

## 4. Test it locally

```bash
./start.sh
```

Open <http://localhost:5173>. Register an account (the first user becomes admin),
upload a reference PDF, and run one check.

Stop it with:

```bash
./stop.sh
```

---

## 5. Set up the public tunnel

```bash
cloudflared tunnel login          # opens browser → pick nsu-plagiarism-checker.me
cloudflared tunnel create nsu-campus-tunnel   # note the UUID it prints
cloudflared tunnel route dns nsu-campus-tunnel nsu-plagiarism-checker.me --overwrite-dns
```

Create the config file:

```bash
nano ~/.cloudflared/config.yml
```

Paste this, replacing `<YOUR_UUID>` and `<USERNAME>`:

```yaml
tunnel: <YOUR_UUID>
credentials-file: /home/<USERNAME>/.cloudflared/<YOUR_UUID>.json

ingress:
  - hostname: nsu-plagiarism-checker.me
    service: http://localhost:5173
  - service: http_status:404
```

Install it as a background service:

```bash
sudo cloudflared service install
sudo systemctl enable --now cloudflared
```

With `./start.sh` running, open <https://nsu-plagiarism-checker.me> to confirm it works.

---

## 6. (Optional) Restrict to NSU network

In the Cloudflare Dashboard → **Security → WAF → Custom Rules**, create a rule:

- **Field:** IP Source Address
- **Operator:** is not in
- **Value:** NSU's public IP range (ask NSU IT)
- **Action:** Block

---

## Quick reference

| Action | Command |
|--------|---------|
| Start app | `./start.sh` |
| Stop app | `./stop.sh` |
| List models | `ollama list` |
| Reset embeddings | `cd backend && source venv/bin/activate && python reset_chroma.py` |

Logs are in `.run/backend.log` and `.run/frontend.log`.
`start.sh` / `stop.sh` do not control Ollama.

---

## Common fixes

- **Port already in use** → run `./stop.sh` first.
- **Checks fail instantly** → Ollama isn't running or the model is missing (`ollama list`, then `ollama pull nomic-embed-text`).
- **`ECONNREFUSED 127.0.0.1:8000`** → backend isn't up; check `.run/backend.log`.
- **Site shows 404** → confirm `http://localhost:5173` loads locally, then `sudo systemctl restart cloudflared`.
