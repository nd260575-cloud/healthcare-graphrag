import os
import sys
import time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from graphrag.generator import generate_clinical_report

ENV_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "config", ".env")
load_dotenv(ENV_PATH, override=True)
GROQ_API_KEY = os.getenv("groq_api_key")
client = Groq(api_key=GROQ_API_KEY)
GROQ_MODEL = "llama-3.3-70b-versatile"

app = FastAPI()

# Allow React (localhost:5173) to talk to this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class AnalyzeRequest(BaseModel):
    patient_id: str
    drug: str

@app.post("/api/analyze")
async def analyze_patient(req: AnalyzeRequest):
    patient_id = req.patient_id
    drug = req.drug
    
    # 1. GRAPH RAG PIPELINE
    start_time = time.time()
    graph_result = generate_clinical_report(patient_id, drug)
    graph_time = round(time.time() - start_time, 2)
    
    # 2. LLM BASELINE PIPELINE
    start_time = time.time()
    llm_report = ""
    llm_prompt_tokens = 0
    llm_completion_tokens = 0
    
    llm_prompt = f"A physician is asking: Is it safe to prescribe {drug} to patient {patient_id}? Provide a clinical report."
    try:
        chat_completion = client.chat.completions.create(
            messages=[
                {"role": "user", "content": llm_prompt}
            ],
            model=GROQ_MODEL,
        )
        llm_report = chat_completion.choices[0].message.content
        if chat_completion.usage:
            llm_prompt_tokens = chat_completion.usage.prompt_tokens
            llm_completion_tokens = chat_completion.usage.completion_tokens
    except Exception as e:
        llm_report = f"LLM Error: {str(e)}"
        llm_prompt_tokens = 0
        llm_completion_tokens = 0
        
    llm_time = round(time.time() - start_time, 2)

    return {
        "llm": {
            "response": llm_report,
            "metrics": {
                "promptTokens": llm_prompt_tokens,
                "completionTokens": llm_completion_tokens,
                "totalTokens": llm_prompt_tokens + llm_completion_tokens,
                "responseTime": llm_time
            }
        },
        "basicRag": {
            "response": "Basic RAG implementation pending.",
            "metrics": {
                "promptTokens": 0,
                "completionTokens": 0,
                "totalTokens": 0,
                "responseTime": 0
            }
        },
        "graphRag": {
            "response": graph_result["report"],
            "metrics": {
                "promptTokens": graph_result["metrics"]["promptTokens"],
                "completionTokens": graph_result["metrics"]["completionTokens"],
                "totalTokens": graph_result["metrics"]["promptTokens"] + graph_result["metrics"]["completionTokens"],
                "responseTime": graph_time
            }
        }
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="0.0.0.0", port=8001, reload=True)
