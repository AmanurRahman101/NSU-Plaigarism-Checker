# NSU Plagiarism Checker - Complete Setup & Deployment Guide

This document is the **master runbook** for deploying the NSU Plagiarism Checker on a completely brand-new, factory-reset Windows PC (e.g., a new dedicated faculty PC at North South University). 

Follow these steps exactly from top to bottom.

---

## Phase 1: Verify & Install Core Dependencies

Since this may be an existing faculty PC, first open PowerShell and run these commands to check if the tools are already installed:

```powershell
git --version
python --version
node --version
ollama --version
cloudflared --version
```

If any command returns an error (like "is not recognized"), you must install that specific missing tool. Otherwise, you can skip it!

1. **Git**: Download from [git-scm.com](https://git-scm.com/).
2. **Python (3.11 or 3.12)**: Download from [python.org](https://www.python.org/downloads/).
   - **CRITICAL:** During the Python installer, you *must* check the box that says **"Add python.exe to PATH"** at the very bottom.
3. **Node.js (v20+)**: Download the "LTS" version from [nodejs.org](https://nodejs.org/).
4. **Ollama**: Download from [ollama.ai](https://ollama.ai/).
5. **Cloudflared**: Open PowerShell as Administrator and run:
   ```powershell
   winget install Cloudflare.cloudflared
   ```

---

## Phase 2: AI Model Setup

Once Ollama is installed, its icon should appear in the Windows system tray (bottom right corner). 

1. Open PowerShell and download the embedding model:
   ```powershell
   ollama pull nomic-embed-text
   ```
2. *(If your current project version still utilizes text explanations, also pull the LLM):*
   ```powershell
   ollama pull llama3.2:3b
   ```

---

## Phase 3: Project Clone & Setup

1. Open PowerShell, navigate to where you want the project to live (e.g., `Documents`), and clone the code:
   ```powershell
   cd \Users\<YourUsername>\Documents
   git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
   cd NSU-Plaigarism-Checker
   ```

2. **Set up the Backend (Python):**
   ```powershell
   cd backend
   py -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
   *(If PowerShell throws a red error about scripts being disabled, run this first: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force`, then try activating again).*

3. **Set up the Frontend (React):**
   ```powershell
   cd ..\frontend
   npm ci
   ```

At this point, you can test the app locally by double-clicking the `start.bat` file in the project folder. Ensure `localhost:5173` successfully loads before moving to Phase 4.

---

## Phase 4: Construct the Cloudflare Tunnel

We now bridge the local server to your public custom domain without exposing ports on the university router.

1. Open a new PowerShell window and log in to Cloudflare:
   ```powershell
   cloudflared tunnel login
   ```
   *(This will open a browser. Log in and select the `nsu-plagiarism-checker.me` domain).*

2. Create the tunnel specifically for this PC:
   ```powershell
   cloudflared tunnel create nsu-campus-tunnel
   ```
   *(Take note of the UUID it spits out—you will need this in a moment).*

3. Route your custom domain to this new tunnel:
   ```powershell
   cloudflared tunnel route dns nsu-campus-tunnel nsu-plagiarism-checker.me --overwrite-dns
   ```

---

## Phase 5: Tunnel Configuration & Service

1. Navigate to the `.cloudflared` directory inside your Windows user folder:
   `C:\Users\<YourUsername>\.cloudflared\`

2. Inside that folder, create a new text file named `config.yml`.
3. Open `config.yml` in Notepad and paste the following, replacing `<YOUR_UUID>` with the Tunnel ID from Phase 4:

   ```yaml
   tunnel: <YOUR_UUID>
   credentials-file: C:\Users\<YourUsername>\.cloudflared\<YOUR_UUID>.json

   ingress:
     - hostname: nsu-plagiarism-checker.me
       service: http://localhost:5173
     - service: http_status:404
   ```

4. Make the tunnel run in the background permanently (even after reboots):
   - Open PowerShell **as Administrator**.
   - Run:
     ```powershell
     cloudflared service install
     ```
   - Cloudflare is now a permanent Windows Service.

---

## Phase 6: WAF Security Bouncer (NSU Network Only)

To prevent anyone off-campus from accessing the heavy AI process:

1. Ask NSU IT for the Campus Wi-Fi Public IP range (e.g., `103.26.0.0/16`).
2. Go to the Cloudflare Dashboard: **Security** → **WAF** → **Custom Rules**.
3. Create a new rule:
   - **Name:** "Block non-NSU Traffic"
   - **Field:** `IP Source Address`
   - **Operator:** `is not in`
   - **Value:** Enter the NSU IP block (or exact IP).
   - **Action:** `Block`
4. Click **Deploy**.

**You are completely done!** The PC is fully configured, secured, and publicly bridged. As long as `start.bat` is running, the campus has full access.
