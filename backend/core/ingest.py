import os
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_ollama import OllamaEmbeddings
from langchain_chroma import Chroma

SOURCE_DIR = "../data/source_papers"
DB_DIR = "../data/chroma_db"

embeddings = OllamaEmbeddings(model="nomic-embed-text")
vector_db = Chroma(persist_directory=DB_DIR, embedding_function=embeddings)

# checks duplicate data to avoid them
def get_already_processed_files():
    # Get all metadata from the DB
    results = vector_db.get()
    if not results['metadatas']:
        return set()
    
    # Extract unique filenames from the metadata
    processed_files = {m['source'] for m in results['metadatas'] if 'source' in m}
    return processed_files

def ingest_pdfs():
    # 1. Find out what we already have
    already_done = get_already_processed_files()
    
    for file in os.listdir(SOURCE_DIR):
        if file.endswith(".pdf"):
            file_path = os.path.join(SOURCE_DIR, file)
            
            # 2. Check if the file path is already in the DB
            if file_path in already_done:
                print(f"Skipping {file} (already in database)")
                continue
                
            print(f"--- Processing New File: {file} ---")
            loader = PyPDFLoader(file_path)
            data = loader.load()
            
            text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
            chunks = text_splitter.split_documents(data)
            
            vector_db.add_documents(chunks)
            print(f"Added {len(chunks)} new chunks to the database.")

if __name__ == "__main__":
    if not os.path.exists(SOURCE_DIR):
        os.makedirs(SOURCE_DIR)
        print(f"Put your PDFs in {SOURCE_DIR} and run again.")
    else:
        ingest_pdfs()