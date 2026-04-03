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
        lines = text.split('\\n')
        valid_lines = []
        for line in lines:
            clean_line = line.strip()
            if not clean_line:
                valid_lines.append(line)
                continue
                
            words = clean_line.split()
            
            # Title
            if is_first_chunk:
                is_first_chunk = False
                if len(words) < 15 and not any(c in string.punctuation for c in clean_line):
                    continue
                    
            if len(words) < 10:
                continue
                
            if len(words) < 15 and not re.search(r'[.!?:]$', clean_line):
                continue
                
            if not any(c in string.punctuation for c in clean_line):
                continue
                
            valid_lines.append(line)
            
        cleaned.append('\\n'.join(valid_lines))
    return cleaned
'''

if 'def _filter_structural_headings' not in content:
    content = content.replace('def _drop_repeated_headers', func_to_add + '\n\ndef _drop_repeated_headers')

old_extract = '''    cleaned_pages = _drop_repeated_headers_footers(page_texts)
    trimmed_pages = _trim_bibliography_pages(cleaned_pages)
    merged_text = "\\n\\n".join([page for page in trimmed_pages if _normalize_space(page)])'''

new_extract = '''    cleaned_pages = _drop_repeated_headers_footers(page_texts)
    trimmed_pages = _trim_bibliography_pages(cleaned_pages)
    
    # Prune titles and structural lines before passing to similarity engines
    trimmed_pages = _filter_structural_headings(trimmed_pages)
    
    merged_text = "\\n\\n".join([page for page in trimmed_pages if _normalize_space(page)])'''

content = content.replace(old_extract, new_extract)

with open('core/ithenticate.py', 'w', encoding='utf-8') as f:
    f.write(content)
print('Done format')
