import os
import re

with open('core/ithenticate.py', 'r', encoding='utf-8') as f:
    content = f.read()

func_to_add = '''
def _filter_structural_headings(page_texts: list[str]) -> list[str]:
    import string, re
    cleaned = []
    is_first_chunk = True

    for text in page_texts:
        # Split by paragraph blocks rather than single hard-wrapped lines
        # to avoid destroying valid sentences that wrap across lines
        chunks = re.split(r'\\n\\s*\\n+', text)
        valid_chunks = []
        for chunk in chunks:
            clean_chunk = chunk.strip()
            if not clean_chunk:
                valid_chunks.append(chunk)
                continue
                
            # Collapse internal spacing for word counting
            words = clean_chunk.split()
            
            # Title
            if is_first_chunk:
                is_first_chunk = False
                if len(words) < 15 and not any(c in string.punctuation for c in clean_chunk):
                    continue
                    
            # Minimum length
            if len(words) < 10:
                continue
                
            # Section Headings
            if len(words) < 15 and not re.search(r'[.!?:]$', clean_chunk):
                continue
                
            # Structural/Garbage Text (no punctuation at all)
            if not any(c in string.punctuation for c in clean_chunk):
                continue
                
            valid_chunks.append(chunk)
            
        cleaned.append('\\n\\n'.join(valid_chunks))
    return cleaned
'''

# REPLACE THE OLD FUNC
content = re.sub(r'def _filter_structural_headings.*?return cleaned\n', func_to_add.strip() + '\n', content, flags=re.DOTALL)

with open('core/ithenticate.py', 'w', encoding='utf-8') as f:
    f.write(content)
print('Done parsing chunks')
