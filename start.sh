#!/bin/bash
echo "Starting Ollama in the background..."
ollama serve &

# Wait for Ollama to boot up
echo "Waiting 10 seconds for Ollama engine to start..."
sleep 10

# NOTE: Change 'llama3' to whatever model your code actually uses (e.g., mistral, phi3)
echo "Pulling the LLM model (this will take a few minutes)..."
ollama pull llama3

echo "Pulling the embeddings model..."
ollama pull nomic-embed-text

echo "Starting FastAPI backend..."
cd backend
# Hugging Face requires applications to listen on port 7860
uvicorn api.main:app --host 0.0.0.0 --port 7860