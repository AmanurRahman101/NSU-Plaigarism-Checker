import os

with open('core/ithenticate.py', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add import
if 'from nltk.tokenize import sent_tokenize' not in content:
    content = content.replace('from nltk.stem import PorterStemmer\n', 'from nltk.stem import PorterStemmer\nfrom nltk.tokenize import sent_tokenize\n')

# 2. Add matched_query_sentence_set at top of function
old_init = '''    exact_matches: list[dict[str, Any]] = []
    paraphrase_matches: list[dict[str, Any]] = []
    matched_sources: list[dict[str, Any]] = []
    warnings: list[str] = []

    union_source_fingerprints: set[str] = set()
    matched_query_paragraph_indexes: set[int] = set()'''

new_init = '''    exact_matches: list[dict[str, Any]] = []
    paraphrase_matches: list[dict[str, Any]] = []
    matched_sources: list[dict[str, Any]] = []
    warnings: list[str] = []

    union_source_fingerprints: set[str] = set()
    matched_query_paragraph_indexes: set[int] = set()
    matched_query_sentence_set: set[str] = set()'''
content = content.replace(old_init, new_init)

# 3. Modify paragraph matching loop
old_loop = '''                if score >= PARAPHRASE_THRESHOLD and _is_valid_match(query_text):
                    semantic_scores.append(score)
                    matched_query_paragraph_indexes.add(q_idx)
                    document_page = query_paragraph_pages[q_idx] if q_idx < len(query_paragraph_pages) else 1

                    paraphrase_matches.append(
                        {
                            "matched_text": query_paragraphs[q_idx],
                            "source_text": source_paragraphs[best_idx] if best_idx < len(source_paragraphs) else "",
                            "source_document": source_doc.document_name,
                            "source_owner": source_doc.owner,
                            "match_type": "paraphrase",
                            "similarity_score": round(score * 100.0, 2),
                            "document_page": document_page,
                            "source_page": 0,
                        }
                    )'''


new_loop = '''                if score >= PARAPHRASE_THRESHOLD and _is_valid_match(query_text):
                    q_sentences = sent_tokenize(query_text)
                    s_text_raw = source_paragraphs[best_idx] if best_idx < len(source_paragraphs) else ""
                    s_sentences = sent_tokenize(s_text_raw) if s_text_raw else []

                    if not q_sentences or not s_sentences:
                        continue

                    q_sent_emb = encode_paragraphs(q_sentences)
                    s_sent_emb = encode_paragraphs(s_sentences)
                    
                    if len(q_sent_emb) > 0 and len(s_sent_emb) > 0:
                        sent_sim_matrix = np.matmul(q_sent_emb, s_sent_emb.T)
                        
                        consecutive_matches = []
                        document_page = query_paragraph_pages[q_idx] if q_idx < len(query_paragraph_pages) else 1
                        
                        for qs_idx, q_sent in enumerate(q_sentences):
                            best_s_idx = int(np.argmax(sent_sim_matrix[qs_idx]))
                            sent_score = float(sent_sim_matrix[qs_idx, best_s_idx])
                            
                            if sent_score >= PARAPHRASE_THRESHOLD and _is_valid_match(q_sent):
                                semantic_scores.append(sent_score)
                                matched_query_sentence_set.add(q_sent)
                                consecutive_matches.append((q_sent, s_sentences[best_s_idx], sent_score))
                            else:
                                if consecutive_matches:
                                    merged_q = " ".join([m[0] for m in consecutive_matches])
                                    merged_s = " ".join([m[1] for m in consecutive_matches])
                                    avg_score = sum([m[2] for m in consecutive_matches]) / len(consecutive_matches)
                                    paraphrase_matches.append({
                                        "matched_text": merged_q,
                                        "source_text": merged_s,
                                        "source_document": source_doc.document_name,
                                        "source_owner": source_doc.owner,
                                        "match_type": "paraphrase",
                                        "similarity_score": round(avg_score * 100.0, 2),
                                        "document_page": document_page,
                                        "source_page": 0,
                                    })
                                    consecutive_matches = []
                                    
                        if consecutive_matches:
                            merged_q = " ".join([m[0] for m in consecutive_matches])
                            merged_s = " ".join([m[1] for m in consecutive_matches])
                            avg_score = sum([m[2] for m in consecutive_matches]) / len(consecutive_matches)
                            paraphrase_matches.append({
                                "matched_text": merged_q,
                                "source_text": merged_s,
                                "source_document": source_doc.document_name,
                                "source_owner": source_doc.owner,
                                "match_type": "paraphrase",
                                "similarity_score": round(avg_score * 100.0, 2),
                                "document_page": document_page,
                                "source_page": 0,
                            })'''

content = content.replace(old_loop, new_loop)

# 4. Modify scoring logic
old_score_calc = '''    overall_semantic_score = 0.0
    if query_paragraphs:
        overall_semantic_score = round(
            (len(matched_query_paragraph_indexes) / len(query_paragraphs)) * 100.0,
            2,
        )'''

new_score_calc = '''    # Calculate word-based semantic matching percentage
    matched_word_count = sum(len(s.split()) for s in matched_query_sentence_set)
    total_word_count = sum(len(p.split()) for p in query_paragraphs)

    overall_semantic_score = 0.0
    if total_word_count > 0:
        overall_semantic_score = round((matched_word_count / total_word_count) * 100.0, 2)'''

content = content.replace(old_score_calc, new_score_calc)

with open('core/ithenticate.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("Applied!")
