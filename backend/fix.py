
with open('core/ithenticate.py', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if 'for phrase in ACADEMIC_BLACKLIST:' in line:
        start_idx = i
        lines[i] = '    # rule 3: EXCLUDE COMMON ACADEMIC TEMPLATE PHRASES\n'
        lines[i+1] = '    text_clean = text_lower.strip(string.punctuation)\n'
        lines[i+2] = '    if any(phrase == text_clean for phrase in ACADEMIC_BLACKLIST):\n'
        break

with open('core/ithenticate.py', 'w', encoding='utf-8') as f:
    f.writelines(lines)

