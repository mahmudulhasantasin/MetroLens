# CivicEye AI — Development Environment & Serena MCP Setup

## 1. Local Toolchain Status (Verified 2026-12-04)

| Tool | Status | Version / Path |
| :--- | :--- | :--- |
| **OS** | Windows | Workspace: `C:\Users\tasin\Desktop\civicProject` |
| **Python** | Installed | `3.14.4` (`pip 26.0.1`, global `onnxruntime 1.30.0` present) |
| **Node.js / npm** | Installed | Node `v24.22.3` / npm `11.19.1` |
| **Git** | Installed | `2.52.0.windows.1` |
| **Docker** | Not installed | Container build verified via `backend/Dockerfile` on host/CI |
| **uv / uvx** | Not installed | Required for Serena MCP `uvx` launch |
| **Serena MCP** | Not configured | `%USERPROFILE%\.gemini\config\mcp_config.json` exists (`0` bytes, empty) |

---

## 2. Serena MCP Setup (Manual Steps Required)

Because `uv`/`uvx` are not installed and modifying global user configs requires your explicit action, follow these exact steps if you want Serena MCP active before implementation:

### Step A: Install `uv` (includes `uvx`)
Open PowerShell and run:
```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```
Restart your terminal/IDE and verify:
```powershell
uv --version
uvx --version
```

### Step B: Configure Antigravity Global MCP Config
Edit `C:\Users\tasin\.gemini\config\mcp_config.json` (currently `0` bytes; if you add other servers later, preserve every existing key under `"mcpServers"`):

```json
{
  "mcpServers": {
    "serena": {
      "command": "uvx",
      "args": [
        "--from",
        "git+https://github.com/oraios/serena",
        "serena",
        "start-mcp-server",
        "--context",
        "ide"
      ]
    }
  }
}
```
*(Note: You can also inspect or manage MCP servers in the Antigravity UI via **Additional Options (...) > MCP Servers**.)*

### Step C: Restart Antigravity & Activate the Project
1. Fully restart Antigravity so the Language Server loads `mcp_config.json` and discovers Serena's tools.
2. Once connected, activate the project root (`C:\Users\tasin\Desktop\civicProject`) using Serena's project activation tool (`activate_project`).

*(If you prefer not to install `uv`/Serena right now, implementation can proceed transparently using targeted CLI searches, Python AST checks, and scoped file reads.)*

---

## 3. Project-Specific Python Virtual Environment

Do **not** install project dependencies into the global Python 3.14 interpreter. Always use a dedicated backend virtual environment:

```powershell
cd C:\Users\tasin\Desktop\civicProject\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### Python Version Guidance
- **Verified**: All planned backend dependencies (`fastapi`, `pydantic`, `pydantic-core`, `pydantic-settings`, `sqlalchemy`, `psycopg-binary`, `asyncpg`, `supabase`, `pyjwt`, `cryptography`, `onnxruntime`, `numpy`, `pillow`, `opencv-python-headless`, `python-multipart`, `slowapi`, `uvicorn`, `httpx`) publish prebuilt `cp314` (`win_amd64`), `abi3`, or pure-Python wheels on PyPI as of 2026-12-04.
- **Container Runtime Pin**: `backend/Dockerfile` will use `python:3.12-slim` (LTS stability on Debian Bookworm/Trixie), while local development works cleanly on Python `3.14.4` inside `backend/.venv`.

---

## 4. Frontend Setup

```powershell
cd C:\Users\tasin\Desktop\civicProject\frontend
npm install
npm run dev
```
