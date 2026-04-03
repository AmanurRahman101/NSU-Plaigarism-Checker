import os
import re

with open('core/ithenticate.py', 'r', encoding='utf-8') as f:
    content = f.read()

func_old = re.search(r'def _filter_structural_headings.*?return cleaned\n', content, flags=re.DOTALL).group(0)

func_to_add = '''def _filter_structural_headings(page_texts: list[str]) -> list[str]:
    import string, re
    cleaned = []
    is_first_chunk = True

    for text in page_texts:
        chunks = re.split(r'\\n\\s*\\n+', text)
        valid_chunks = []
        for chunk in chunks:
            clean_chunk = chunk.strip()
            if not clean_chunk:
                valid_chunks.append(chunk)
                continue
                
            words = clean_chunk.split()
            
            if is_first_chunk:
                is_first_chunk = False
                if len(words) < 15 and not any(c in string.punctuation for c in clean_chunk):
                    continue
                    
            if len(words) < 10:
                continue
                
            if len(words) < 15 and not re.search(r'[.!?:]$', clean_chunk):
                continue
                
            if not any(c in string.punctuation for c in clean_chunk):
                continue
                
            valid_chunks.append(chunk)
            
        cleaned.append('\\n\\n'.join(valid_chunks))
    return cleaned
'''

content = content.replace(func_old, func_to_add)

with open('core/ithenticate.py', 'w', encoding='utf-8') as f:
    f.write(content)
print('Done parsing chunks')
