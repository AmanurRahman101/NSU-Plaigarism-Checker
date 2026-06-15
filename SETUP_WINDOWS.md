# NSU Plagiarism Checker - Windows Setup

How to host the app on Windows, from a clean PC to a public URL.
Public access uses a **Cloudflare Tunnel** — no router ports are opened.

> Linux/Ubuntu users: see **[SETUP_LINUX.md](SETUP_LINUX.md)**.

---

## 1. Install dependencies

Open PowerShell and check what you already have:

```powershell
git --version
python --version
node --version
ollama --version
cloudflared --version
```

Install whatever is missing:

1. **Git** — [git-scm.com](https://git-scm.com/)
2. **Python 3.11 or 3.12** — [python.org](https://www.python.org/downloads/)
   (NOT 3.14, it breaks ChromaDB. Check **"Add python.exe to PATH"** during install.)
3. **Node.js 20+ (LTS)** — [nodejs.org](https://nodejs.org/)
4. **Ollama** — [ollama.ai](https://ollama.ai/) (runs from the system tray)
5. **Cloudflared** — in PowerShell as Administrator:
   ```powershell
   winget install Cloudflare.cloudflared
   ```

---

## 2. Get the AI model

```powershell
ollama pull nomic-embed-text
```

---

## 3. Set up the project

```powershell
cd \Users\<YourUsername>\Documents
git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
cd NSU-Plaigarism-Checker

# Backend
cd backend
py -3.11 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd ..

# Frontend
cd frontend
npm ci
cd ..
```

> If PowerShell blocks activation, run once:
> `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force`

---

## 4. Test it locally

Double-click **`start.bat`** (or run `.\start.bat`).

Open <http://localhost:5173>. Register an account (the first user becomes admin),
upload a reference PDF, and run one check.

Stop it with **`stop.bat`**.

---

## 5. Set up the public tunnel

```powershell
cloudflared tunnel login          # opens browser → pick nsu-plagiarism-checker.me
cloudflared tunnel create nsu-campus-tunnel   # note the UUID it prints
cloudflared tunnel route dns nsu-campus-tunnel nsu-plagiarism-checker.me --overwrite-dns
```

Create `C:\Users\<YourUsername>\.cloudflared\config.yml` (save as **All Files**, not `.txt`)
and paste this, replacing `<YOUR_UUID>` and `<YourUsername>`:

```yaml
tunnel: <YOUR_UUID>
credentials-file: C:\Users\<YourUsername>\.cloudflared\<YOUR_UUID>.json

ingress:
  - hostname: nsu-plagiarism-checker.me
    service: http://localhost:5173
  - service: http_status:404
```

Install it as a background service — in PowerShell as Administrator:

```powershell
cloudflared service install
```

With `start.bat` running, open <https://nsu-plagiarism-checker.me> to confirm it works.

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
| Start app | `start.bat` |
| Stop app | `stop.bat` |
| List models | `ollama list` |
| Reset embeddings | `cd backend` → `.\venv\Scripts\Activate.ps1` → `python reset_chroma.py` |

`start.bat` / `stop.bat` do not control Ollama.

---

## Common fixes

- **`npm` not recognized** → install Node 20+ and reopen the terminal.
- **PowerShell blocks venv activation** → `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force`
- **Checks fail instantly** → Ollama isn't running or the model is missing (`ollama list`, then `ollama pull nomic-embed-text`).
- **`ECONNREFUSED 127.0.0.1:8000`** → backend isn't up; start it on `127.0.0.1:8000`.
- **Site shows 404** → confirm `http://localhost:5173` loads locally, and that `config.yml` isn't saved as `config.yml.txt`.
