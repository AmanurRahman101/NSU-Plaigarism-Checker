# Use Ubuntu 24.04 as the base OS
FROM ubuntu:24.04

# Prevent timezone interactive prompts from hanging the build
ENV DEBIAN_FRONTEND=noninteractive

# 1. Install System Dependencies (Python, Node.js, Git, Curl, Zstd)
RUN apt-get update && apt-get install -y \
    python3 python3-pip python3-venv curl git zstd \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs

# 2. Install Ollama AI engine
RUN curl -fsSL https://ollama.com/install.sh | sh

# Set the working directory
WORKDIR /app

# Copy all project files into the Docker container
COPY . .

# 3. Build the React Frontend and move it to the backend folder
RUN cd frontend \
    && npm ci \
    && npm run build \
    && mv dist ../backend/dist

# 4. Install Python Dependencies
# We use the system Python environment with --break-system-packages 
# because it's an isolated Docker container
RUN cd backend \
    && pip3 install --break-system-packages --no-cache-dir -r requirements.txt

# 5. Expose the required port for Hugging Face Spaces
EXPOSE 7860

# 6. Set generic permissions so Hugging Face user can write to the database and uploads directory
RUN chmod -R 777 /app

# 7. Make script executable and run it
RUN chmod +x start.sh
CMD ["./start.sh"]