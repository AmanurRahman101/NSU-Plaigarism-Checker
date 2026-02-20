from langchain_ollama import OllamaLLM, OllamaEmbeddings
from langchain_chroma import Chroma
from langchain_core.prompts import ChatPromptTemplate
from langchain_classic.chains import create_retrieval_chain
from langchain_classic.chains.combine_documents import create_stuff_documents_chain

# 1. Setup the Local Engine and Database
DB_DIR = "../data/chroma_db"
llm = OllamaLLM(model="llama3.2:1b")  # Using Llama 3.2 1B for lower memory usage
embeddings = OllamaEmbeddings(model="nomic-embed-text")
vector_db = Chroma(persist_directory=DB_DIR, embedding_function=embeddings)

# 2. Setup the Retriever (The part that searches the DB)
# k=3 means it will pull the 3 most relevant paragraphs
retriever = vector_db.as_retriever(search_kwargs={"k": 10})

# 3. Create the Prompt Template
# This tells the AI: "Only use the text provided to answer the question."
system_prompt = (
    "You are a research assistant. I have provided 10 chunks from a document. "
    "The title and author are usually in the first few chunks. "
    "Examine all chunks carefully. If you see a large centered text or a formal title, report it. "
    "\n\n"
    "Context: {context}"
)

prompt = ChatPromptTemplate.from_messages(
    [
        ("system", system_prompt),
        ("human", "{input}"),
    ]
)

# 4. Create the Chain
question_answer_chain = create_stuff_documents_chain(llm, prompt)
rag_chain = create_retrieval_chain(retriever, question_answer_chain)

def ask_question(query):
    print(f"\nSearching for: {query}...")
    response = rag_chain.invoke({"input": query})
    
    print("\n--- AI Response ---")
    print(response["answer"])
    
    print("\n--- Sources Used ---")
    for doc in response["context"]:
        print(f"- {doc.metadata['source']} (Page {doc.metadata.get('page', 'N/A')})")

if __name__ == "__main__":
    while True:
        user_input = input("\nAsk about your papers (or type 'exit'): ")
        if user_input.lower() == 'exit':
            break
        ask_question(user_input)