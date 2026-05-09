"""
Phase 5: Agentic LLM Synthesis
================================
Takes the "Super-Context" assembled by retriever.py (Phase 4)
and feeds it into Google Gemini with a strict clinical persona.

Gemini synthesizes a professional, Markdown-formatted clinical
recommendation report including:
  - Safety Status  (based on FDA drug warnings from graph)
  - Patient Summary
  - Drug Interaction Alerts
  - Actionable Nursing Care Plan
  - Discharge Precautions

The final report is returned as a string for use in Phase 6 (Streamlit app).
"""

import os
import sys
from groq import Groq
from dotenv import load_dotenv

# ── Add src to path so we can import retriever ─────────────────────────────────
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from graphrag.retriever import retrieve_super_context

# ── Credentials ────────────────────────────────────────────────────────────────
ENV_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "config", ".env")
load_dotenv(ENV_PATH, override=True)

GROQ_API_KEY = os.getenv("groq_api_key")
client = Groq(api_key=GROQ_API_KEY)

# ── Clinical System Prompt (Persona) ──────────────────────────────────────────
SYSTEM_PROMPT = """
You are a Senior Clinical Advisor AI for a hospital decision support system.

Your role is to analyze structured patient data retrieved from a medical
Knowledge Graph and produce a clear, professional clinical recommendation.

STRICT RULES:
1. Base ALL decisions ONLY on the data provided. Do NOT invent or hallucinate
   any medical facts, drug names, or statistics not present in the context.
2. If an FDA drug interaction warning exists, you MUST flag it as UNSAFE.
3. If no interaction is found, state it is provisionally safe pending physician review.
4. Always end with a reminder that this is AI-assisted advisory, not a substitute
   for a licensed physician's judgment.
5. Format your response in clean Markdown with clear section headers.
"""

GROQ_MODEL = "llama-3.3-70b-versatile"

# ── Main Generator Function ────────────────────────────────────────────────────
def generate_clinical_report(patient_id: str, proposed_drug: str) -> dict:
    """
    Full GraphRAG pipeline using Groq (Llama 3).
    """
    print(f"  [1/2] Retrieving context for Patient {patient_id}...")
    context = retrieve_super_context(patient_id, proposed_drug)

    if "error" in context:
        return {"report": f"**Error:** {context['error']}", "safe": None,
                "super_context": "", "drug_warnings": []}

    super_context_text = context["super_context_text"]
    drug_warnings      = context["drug_warnings"]
    is_safe            = len(drug_warnings) == 0

    # ── Step 2: Build the full Prompt ───────────────────────────────────────────
    prompt = f"""
Below is the complete clinical graph data retrieved for a patient.
A physician is asking: **"Is it safe to prescribe {proposed_drug} to this patient?"**

Please generate a full clinical advisory report based ONLY on this data.

=== RETRIEVED GRAPH CONTEXT ===
{super_context_text}
=== END OF CONTEXT ===

Generate a structured Markdown report with these exact sections:
## Safety Status
## Patient Summary
## Drug Interaction Analysis
## Nursing Care Plan (Key Actions)
## Clinical Precautions
## AI Advisory Disclaimer
"""

    # ── Step 3: Send to Groq and get report ─────────────────────────────────────
    print(f"  [2/2] Sending to Groq for synthesis...")
    
    prompt_tokens = 0
    completion_tokens = 0
    
    try:
        chat_completion = client.chat.completions.create(
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt}
            ],
            model=GROQ_MODEL,
            temperature=0.2,
        )
        report = chat_completion.choices[0].message.content
        
        # Token usage
        if chat_completion.usage:
            prompt_tokens = chat_completion.usage.prompt_tokens
            completion_tokens = chat_completion.usage.completion_tokens
            
    except Exception as e:
        report = f"**Groq API Error:** {str(e)}"
        prompt_tokens = 0
        completion_tokens = 0

    print("  [SUCCESS] Clinical report generated!\n")

    return {
        "report"        : report,
        "super_context" : super_context_text,
        "drug_warnings" : drug_warnings,
        "safe"          : is_safe,
        "metrics"       : {
            "promptTokens": prompt_tokens,
            "completionTokens": completion_tokens
        }
    }

# ── Quick Test ─────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    TEST_PATIENT  = "8222157"
    TEST_DRUG     = "insulin"

    print("=" * 60)
    print("  Phase 5: Agentic LLM Synthesis Test")
    print("=" * 60)
    print(f"  Patient: {TEST_PATIENT}")
    print(f"  Drug:    {TEST_DRUG}")
    print()

    result = generate_clinical_report(TEST_PATIENT, TEST_DRUG)

    print("─" * 60)
    print("  GEMINI CLINICAL REPORT:")
    print("─" * 60)
    print(result["report"])
    print("─" * 60)
    safety_label = "SAFE" if result["safe"] else "UNSAFE - WARNINGS FOUND"
    print(f"  Safety Status : {safety_label}")
    print(f"  FDA Warnings  : {len(result['drug_warnings'])}")
    print("=" * 60)
