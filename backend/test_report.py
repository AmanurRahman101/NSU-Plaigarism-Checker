import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from db.database import SessionLocal
from core.ithenticate import generate_plagiarism_report

db = SessionLocal()
report = generate_plagiarism_report(db, "../robert.pdf", "1", True, True, original_filename="robert.pdf")                                                       
print("FINAL REPORT BEING SENT TO FRONTEND:")
print("overall_similarity_score:", report["overall_similarity_score"])
print("total_exact_matches:", report["total_exact_matches"])
print("total_paraphrase_matches:", report["total_paraphrase_matches"])
if report.get("exact_matches"):
    print("first exact_match text:", report["exact_matches"][0]["matched_text"])
if report.get("paraphrase_matches"):
    print("first paraphrase_match text:", report["paraphrase_matches"][0]["matched_text"])                                                                      

import pprint
pprint.pprint(report["matched_sources"])
db.close()
