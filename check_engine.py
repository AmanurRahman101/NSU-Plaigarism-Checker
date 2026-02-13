from langchain_ollama import OllamaLLM

# This connects to the Ollama app running in your taskbar
llm = OllamaLLM(model="llama3.2:3b")

response = llm.invoke("who is the greatest cricketer of all time? Reply in exactly one line")
print(f"AI Response: {response}")