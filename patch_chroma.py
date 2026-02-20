"""Apply ChromaDB Python 3.14 compatibility patch."""
import sys

config_path = sys.prefix + r"\Lib\site-packages\chromadb\config.py"
with open(config_path, "r") as f:
    content = f.read()

content = content.replace(
    'chroma_coordinator_host = "localhost"',
    'chroma_coordinator_host: str = "localhost"',
)
content = content.replace(
    'chroma_logservice_host = "localhost"',
    'chroma_logservice_host: str = "localhost"',
)
content = content.replace(
    "chroma_logservice_port = 50052",
    "chroma_logservice_port: int = 50052",
)

with open(config_path, "w") as f:
    f.write(content)

print("ChromaDB patch applied successfully.")
