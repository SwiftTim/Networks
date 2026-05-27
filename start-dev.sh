#!/usr/bin/env bash
# NetVision AI — Local Development Startup
# Starts backend (no Docker needed) + opens the frontend

set -e
cd "$(dirname "$0")"

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║         NetVision AI — Dev Startup           ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# ── Check Python
if ! command -v python3 &> /dev/null; then
  echo "❌ python3 not found. Please install Python 3.11+."
  exit 1
fi

# ── Install backend deps (venv)
if [ ! -d "backend/.venv" ]; then
  echo "📦 Creating Python venv..."
  python3 -m venv backend/.venv
fi

echo "📦 Installing backend deps..."
backend/.venv/bin/pip install -q -r backend/requirements.txt

# ── Install frontend deps
if [ ! -d "frontend/node_modules" ]; then
  echo "📦 Installing frontend deps..."
  cd frontend && npm install --silent && cd ..
fi

echo ""
echo "🚀 Starting backend on http://localhost:8000 ..."
backend/.venv/bin/uvicorn backend.main:app \
  --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

echo "🎨 Starting frontend on http://localhost:5173 ..."
cd frontend && npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "✅ NetVision AI is running!"
echo "   Backend:  http://localhost:8000"
echo "   Frontend: http://localhost:5173"
echo "   API docs: http://localhost:8000/docs"
echo ""
echo "   Press Ctrl+C to stop all services."
echo ""

# Cleanup on exit
trap "echo ''; echo '🛑 Stopping...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM

wait
