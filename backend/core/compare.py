import os
from langchain_core.prompts import ChatPromptTemplate
from langchain_ollama import OllamaLLM, OllamaEmbeddings
from langchain_chroma import Chroma
from langchain_community.document_loaders import PyPDFLoader

# 1. Setup
DB_DIR = "../data/chroma_db"
TEST_DIR = "../data/test_zone"
llm = OllamaLLM(model="llama3.2:3b")
#llm = OllamaLLM(model="deepseek-r1:7b")
embeddings = OllamaEmbeddings(model="nomic-embed-text")
vector_db = Chroma(persist_directory=DB_DIR, embedding_function=embeddings)

def run_plagiarism_check(test_file):
    loader = PyPDFLoader(os.path.join(TEST_DIR, test_file))
    pages = loader.load()
    
    print(f"\n--- Checking: {test_file} ---")
    
    # We will check the first 5 meaningful sections to save time
    # (You can loop through all pages for a full scan)
    for i, page in enumerate(pages[:]):
        content = page.page_content[:1000] # Grab a chunk
        
        # Search for the most similar content in our DB
        # fetch_k=20 looks at many candidates, k=1 gives us the top match
        results = vector_db.similarity_search_with_score(content, k=1)
        
        for doc, score in results:
            # Score interpretation: 0 is identical, 1+ is different
            # If score < 0.4, it's a very high similarity
            if score < 0.5:
                print(f"\n[!] POTENTIAL MATCH FOUND on Page {i+1}")
                print(f"Similarity Score: {round((1-score)*100, 2)}%")
                print(f"Matched Source: {doc.metadata.get('source')}")
            
            # if score < 0.05: 
            #         # If the math is nearly 0 (identical), don't waste GPU time asking the AI
            #         print("AI Verdict: DIRECT COPY (Mathematical Match)")
            # else:
            #     # If it's a bit different (e.g., score is 0.2), let the AI judge rephrasing
            #     print("AI Analyzing for rephrasing...")
            #     verdict = llm.invoke(comparison_prompt)
            #     print(f"AI Verdict: {verdict.strip()}")
                
                # Ask AI to explain the similarity
                comparison_prompt = f"""
                Compare these two segments and tell me if the second one is a 
                rephrased version of the first.
                
                Original: {doc.page_content[:500]}
                New: {content[:500]}
                
                Answer only 'High Similarity', 'Low Similarity', or 'Direct Copy'.
                """
                verdict = llm.invoke(comparison_prompt)
                #print(f"AI Verdict: {verdict.strip()}")

if __name__ == "__main__":
    files = [f for f in os.listdir(TEST_DIR) if f.endswith(".pdf")]
    if not files:
        print("Drop a PDF into 'test_zone' to check it.")
    else:
        run_plagiarism_check(files[0])