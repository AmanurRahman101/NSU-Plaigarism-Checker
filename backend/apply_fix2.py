import os, re
with open('core/ithenticate.py', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update thresholds in paragraph matching
old_loop = '''if score >= PARAPHRASE_THRESHOLD and _is_valid_match(query_text):'''
new_loop = '''if score >= 0.70 and _is_valid_match(query_text):'''
content = content.replace(old_loop, new_loop)

# 2. Update sentence-level threshold and min sentence length
old_sent_check = '''                            if sent_score >= PARAPHRASE_THRESHOLD and _is_valid_match(q_sent):'''
new_sent_check = '''                            if len(q_sent.split()) < 10:
                                continue
                            if sent_score >= 0.72 and _is_valid_match(q_sent):'''
content = content.replace(old_sent_check, new_sent_check)

with open('core/ithenticate.py', 'w', encoding='utf-8') as fw:
    fw.write(content)
print('Done thresholds')
