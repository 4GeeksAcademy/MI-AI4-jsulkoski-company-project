#!/bin/bash
# Setup and verification script for Nexova Incident Analysis System

set -e  # Exit on error

echo "=================================================="
echo "  Nexova Incident Analysis - Setup Script"
echo "=================================================="

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check Python
echo -e "\n${YELLOW}[1/4]${NC} Checking Python installation..."
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}✗ Python 3 not found${NC}"
    exit 1
fi
PYTHON_VERSION=$(python3 --version | awk '{print $2}')
echo -e "${GREEN}✓ Python ${PYTHON_VERSION}${NC}"

# Check Node.js
echo -e "\n${YELLOW}[2/4]${NC} Checking Node.js installation..."
if ! command -v node &> /dev/null; then
    echo -e "${RED}✗ Node.js not found${NC}"
    exit 1
fi
NODE_VERSION=$(node --version)
echo -e "${GREEN}✓ Node.js ${NODE_VERSION}${NC}"

# Install backend dependencies
echo -e "\n${YELLOW}[3/4]${NC} Installing backend dependencies..."
if [ -f "services/api/requirements.txt" ]; then
    python3 -m pip install --quiet -r services/api/requirements.txt
    echo -e "${GREEN}✓ Backend dependencies installed${NC}"
else
    echo -e "${RED}✗ requirements.txt not found${NC}"
    exit 1
fi

# Install frontend dependencies
echo -e "\n${YELLOW}[4/4]${NC} Installing frontend dependencies..."
if [ -f "uis/backoffice/package.json" ]; then
    cd uis/backoffice
    npm install --quiet
    cd ../..
    echo -e "${GREEN}✓ Frontend dependencies installed${NC}"
else
    echo -e "${RED}✗ package.json not found${NC}"
    exit 1
fi

echo -e "\n${GREEN}=================================================="
echo -e "  Setup Complete!"
echo -e "==================================================${NC}"

echo -e "\n${YELLOW}Next steps:${NC}"
echo -e "  1. Backend (Terminal 1):"
echo -e "     ${GREEN}python3 -m uvicorn services.api.main:app --reload --host 0.0.0.0 --port 8000${NC}"
echo -e "\n  2. Frontend (Terminal 2):"
echo -e "     ${GREEN}cd uis/backoffice && npm run dev${NC}"
echo -e "\n  3. Open browser:"
echo -e "     ${GREEN}http://localhost:3000${NC}"
echo -e "\n  4. API Docs:"
echo -e "     ${GREEN}http://localhost:8000/docs${NC}"
