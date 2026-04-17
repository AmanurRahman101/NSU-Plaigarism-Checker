import os
from langchain_chroma import Chroma
from langchain_community.embeddings import OllamaEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import PyPDFLoader

# --- CONFIGURATION ---
# These paths are relative to where you run the script (inside 'backend')
DB_PATH = "./nsu_chroma_db"
PAPERS_FOLDER = "./papers"
EMBEDDING_MODEL = "nomic-embed-text" 

def main():
    print(f"🔄 Starting Database Sync...")
    
    # 1. CHECK FOLDERS
    if not os.path.exists(PAPERS_FOLDER):
        os.makedirs(PAPERS_FOLDER)
        print(f"❌ Error: '{PAPERS_FOLDER}' folder was missing. I created it for you.")
        print("👉 Please put some PDF files inside it and run this script again.")
        return

    # 2. CONNECT TO DATABASE
    print("🔌 Connecting to ChromaDB (Local)...")
    embedding_function = OllamaEmbeddings(model=EMBEDDING_MODEL)
    
    vectorstore = Chroma(
        persist_directory=DB_PATH, 
        embedding_function=embedding_function,
        collection_name="nsu_papers"
    )

    # 3. SCAN FILES
    # List A: What is on your Hard Drive?
    files_in_folder = set([f for f in os.listdir(PAPERS_FOLDER) if f.endswith('.pdf')])
    
    # List B: What is already in the Database?
    data = vectorstore.get()
    files_in_db = set()
    if data['metadatas']:
        for meta in data['metadatas']:
            if meta and 'source' in meta:
                # Extract filename from path (e.g., "./papers/doc.pdf" -> "doc.pdf")
                files_in_db.add(os.path.basename(meta['source']))

    print(f"📊 Status: {len(files_in_db)} papers in DB | {len(files_in_folder)} papers in Folder")

    # 4. CALCULATE CHANGES
    new_files = files_in_folder - files_in_db
    deleted_files = files_in_db - files_in_folder

    # 5. HANDLE DELETIONS (If you deleted a PDF)
    if deleted_files:
        print(f"🗑️  Cleaning up {len(deleted_files)} deleted papers...")
        print(f"   (Warning: Deleted files {deleted_files} remain in DB until full reset)")

    # 6. HANDLE ADDITIONS (The Main Part)
    if new_files:
        print(f"🚀 Found {len(new_files)} new papers. Processing...")
        
        # Split text into chunks (800 characters is good for Qwen)
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=100)
        
        for filename in new_files:
            file_path = os.path.join(PAPERS_FOLDER, filename)
            print(f"   📄 Reading: {filename}...")
            
            try:
                # A. Load PDF
                loader = PyPDFLoader(file_path)
                pages = loader.load()
                
                # B. Split into chunks
                chunks = text_splitter.split_documents(pages)
                
                # C. Vectorize & Save (This is the slow part)
                if chunks:
                    print(f"      ---> Vectorizing {len(chunks)} chunks (this may take a moment)...")
                    vectorstore.add_documents(chunks)
                    print("      ✅ Done.")
                else:
                    print("      ⚠️ Skipped (Empty file).")
                    
            except Exception as e:
                print(f"      ❌ Error processing {filename}: {e}")
                
        print("🎉 Success! All new papers added to Database.")
        
    else:
        print("✨ Database is already up to date. No work needed.")

if __name__ == "__main__":
    main()